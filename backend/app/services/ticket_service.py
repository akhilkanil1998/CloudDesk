from fastapi import File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.logging_config import logger
from app.enums.priority import Priority
from app.enums.status import Status
from app.enums.ticketQueryScope import TicketQueryScope
from app.models.attachment import Attachment
from app.models.ticket import Ticket
from app.models.user import User
from app.repositories.ticket_repository import TicketRepository
from app.schemas.ticket import (
    CreateTicketRequest,
    PaginatedTicketResponse,
    TicketResponse,
    UpdateTicketRequest,
)
from app.services.attachment_service import AttachmentService
from app.utils.aws_s3_utils import delete_file_from_s3


class TicketService:
    def __init__(
        self,
        db: Session,
        ticket_repository: TicketRepository,
        attachment_service: AttachmentService,
    ):
        self.db = db
        self.ticket_repository = ticket_repository
        self.attachment_service = attachment_service

    def create_ticket(
        self,
        ticket: CreateTicketRequest,
        current_user: User,
        files: list[UploadFile] | None = None,
    ) -> TicketResponse:

        uploaded_keys = []
        files = files or []

        try:
            ticket = Ticket(
                title=ticket.title,
                description=ticket.description,
                priority=ticket.priority,
                created_by=current_user.id,
            )

            if files:
                self.attachment_service.validate_files(files=files)

            response_ticket = self.ticket_repository.create_ticket(ticket=ticket)
            if files:
                uploaded_keys = self.attachment_service.create_attachment(
                    files=files, ticket_id=response_ticket.id, current_user=current_user
                )

            self.db.commit()

            return response_ticket

        except Exception:
            self.db.rollback()

            for object_key in uploaded_keys:
                try:
                    delete_file_from_s3(
                        object_key,
                    )
                except Exception:
                    logger.exception(
                        "Failed to clean up S3 object: %s",
                        object_key,
                    )

            raise

    def get_all_tickets(self, current_user: User) -> list[Ticket] | None:

        if current_user.role.role_name == "Admin":
            return self.ticket_repository.get_all_tickets()

        if current_user.role.role_name == "Agent":
            return self.ticket_repository.get_all_tickets_by_assignee(current_user.id)

        if current_user.role.role_name == "User":
            return self.ticket_repository.get_all_tickets_by_created_user(
                current_user.id
            )

    def get_ticket_by_id(self, id, current_user: User) -> Ticket | None:

        if current_user.role.role_name == "Admin":
            return self.ticket_repository.get_ticket_by_id(id=id)

        elif current_user.role.role_name == "Agent":
            return self.ticket_repository.get_ticket_by_id_and_assignee(
                id=id, user_id=current_user.id
            )

        elif current_user.role.role_name == "User":
            return self.ticket_repository.get_ticket_by_id_and_created(
                id=id, user_id=current_user.id
            )

    def update_ticket_by_id(
        self, id: int, current_user: User, update_request: UpdateTicketRequest
    ) -> Ticket | None:

        user_role = current_user.role.role_name
        # only the user provided values. Other fields are none
        update_data = update_request.model_dump(exclude_unset=True)
        modified_by = current_user.id

        # No validation for Admin
        if user_role == "Admin":
            return self.ticket_repository.update_ticket_by_id(
                id, modified_by=modified_by, update_request=update_request
            )

        # Fetches the ticket by id and checks the user is authorized to perform changes
        ticket = self.get_ticket_by_id(id, current_user=current_user)

        if user_role == "Agent":
            if not ticket:
                return None
            # forbidden_fields set to tell that it will be rejected.
            forbidden_fields = {"assigned_to"}

        elif user_role == "User":
            forbidden_fields = {"priority", "status", "assigned_to"}

        else:
            raise HTTPException(
                status_code=403, detail="You are not authorized to update tickets."
            )

        requested_forbidden_fields = forbidden_fields & update_data.keys()

        if requested_forbidden_fields:
            raise HTTPException(
                status_code=403,
                detail=(
                    "You cannot update these fields: "
                    + ", ".join(sorted(requested_forbidden_fields))
                ),
            )

        return self.ticket_repository.update_ticket_by_id(
            id, modified_by=modified_by, update_request=update_request
        )

    def delete_ticket_by_id(self, ticket_id: int, current_user: User):
        ticket = self.get_ticket_by_id(ticket_id, current_user=current_user)

        logger.info(
            f"Deleting ticket {ticket_id}, attachments count: {len(ticket.attachments)}"
        )

        if not ticket:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Ticket {ticket_id} not found.",
            )

        # agents cant delete
        if current_user.role.role_name not in ["Admin", "User"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to delete this ticket.",
            )
        attachment_keys = [
            attachment.s3_object_key for attachment in ticket.attachments
        ]

        for object_key in attachment_keys:
            try:
                logger.info(f"Deleting S3 attachment: {object_key}")

                delete_file_from_s3(object_key)
            except Exception:
                logger.exception(
                    "Failed to delete S3 attachment: %s",
                    object_key,
                )

        is_deleted = self.ticket_repository.delete_ticket_by_id(ticket_id=ticket_id)

        if not is_deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Ticket {ticket_id} could not be deleted because it no longer exists.",
            )

        logger.info(f"Ticket {ticket_id} deleted successfully.")

        return f"Ticket {ticket_id} deleted successfully."

    def get_tickets_query(
        self,
        page: int,
        page_size: int,
        current_user: User,
        status: Status | None,
        priority: Priority | None,
    ) -> PaginatedTicketResponse:

        user_id = current_user.id

        if current_user.role.role_name == "Agent":
            scope = TicketQueryScope.ASSIGNED

        elif current_user.role.role_name == "User":
            scope = TicketQueryScope.CREATED

        elif current_user.role.role_name == "Admin":
            scope = TicketQueryScope.ALL

        else:
            raise HTTPException(status_code=403, detail="Invalid user role")

        total, tickets = self.ticket_repository.get_tickets_query(
            scope=scope,
            page=page,
            page_size=page_size,
            user_id=user_id,
            status=status,
            priority=priority,
        )
        total_pages = (total + page_size - 1) // page_size

        ticket_items = [TicketResponse.model_validate(ticket) for ticket in tickets]

        return PaginatedTicketResponse(
            items=ticket_items,
            page=page,
            page_size=page_size,
            total=total,
            total_pages=total_pages,
        )

from botocore.exceptions import BotoCoreError, ClientError
from fastapi import File, HTTPException, UploadFile, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.logging_config import logger
from app.models.user import User
from app.repositories.attachment_repository import AttachmentRepository
from app.utils.aws_s3_utils import delete_file_from_s3, upload_file_to_s3
from app.models.attachment import Attachment
from app.core.config import settings
from pathlib import Path


class AttachmentService:
    ALLOWED_FILE_TYPES = {  # noqa: RUF012
        ".pdf": "application/pdf",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }

    def __init__(self, db: Session, attachment_repository: AttachmentRepository):
        self.db = db
        self.attachment_repository = attachment_repository

    def validate_files(self, files: list[UploadFile]) -> None:
        max_files = settings.MAX_ATTACHMENT_FILES
        max_file_size = settings.MAX_ATTACHMENT_SIZE_MB * 1024 * 1024   

        if len(files) > max_files:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Maximum {max_files} attachments are allowed.",
            )

        for file in files:
            if not file.filename:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Filename is missing.",
                )

            extension = Path(file.filename).suffix.lower()

            expected_mime_type = self.ALLOWED_FILE_TYPES.get(extension)

            if expected_mime_type is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid file extension.",
                )

            if file.content_type != expected_mime_type:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="File extension and MIME type do not match.",
                )

            if file.size is None or file.size > max_file_size:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File size must not exceed {settings.MAX_ATTACHMENT_SIZE_MB} MB.",
                )

    def create_attachment(
        self,
        ticket_id: int,
        current_user: User,
        files: list[UploadFile] | None = None,
    ) -> str:

        uploaded_keys = []
        files = files or []

        for file in files:
            try:
                file_object_key = upload_file_to_s3(file=file, folder_name=ticket_id)
                uploaded_keys.append(file_object_key)

                self.attachment_repository.create_attachment(
                    Attachment(
                        ticket_id=ticket_id,
                        file_name=file.filename,
                        s3_object_key=file_object_key,
                        uploaded_by=current_user.id,
                    )
                )

            except (
                SQLAlchemyError,
                BotoCoreError,
                ClientError,
                HTTPException,
                OSError,
                RuntimeError,
                ValueError,
            ):
                # Clean up the current S3 object if it was uploaded
                if file_object_key:
                    try:
                        delete_file_from_s3(file_object_key)
                        uploaded_keys.remove(file_object_key)

                    except Exception:
                        logger.exception(
                            "Failed to clean up S3 object: %s",
                            file_object_key,
                        )

                raise

        return uploaded_keys

    # Deletes the attachments in the ticket
    def delete_all_attachments_by_ticket_id(self, ticket_id: int):

        try:
            attachments = (
                self.attachment_repository.delete_all_attachments_by_ticket_id(
                    ticket_id=ticket_id
                )
            )

            if attachments:
                for attachment in attachments:
                    delete_file_from_s3(s3_object_key=attachment.s3_object_key)
                    logger.info(f"Attachment {attachment.id} deleted successfully.")

            if not attachment:
                raise HTTPException(status_code=404, detail="Attachment not found")
        except (
            SQLAlchemyError,
            BotoCoreError,
            ClientError,
            HTTPException,
            OSError,
            RuntimeError,
            ValueError,
        ):
            self.db.rollback()
            logger.exception("Unable to delete attachment")
            raise

    def delete_attachment_by_attachment_id(self, attachment_id: int, ticket_id: int):

        try:
            attachment = self.attachment_repository.delete_attachment_by_attachment_id(
                attachment_id=attachment_id, ticket_id=ticket_id
            )

            if attachment:
                delete_file_from_s3(
                    s3_object_key=attachment.s3_object_key,
                )
                self.db.commit()
                logger.info(f"Attachment {attachment.id} deleted successfully.")

            if not attachment:
                raise HTTPException(status_code=404, detail="Attachment not found")

        except (
            SQLAlchemyError,
            BotoCoreError,
            ClientError,
            HTTPException,
            OSError,
            RuntimeError,
            ValueError,
        ):
            self.db.rollback()
            logger.exception("Unable to delete attachment")
            raise

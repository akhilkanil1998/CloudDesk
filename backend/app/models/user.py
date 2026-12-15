#this represents the database tables.
from sqlalchemy import String,Integer,DateTime,ForeignKey,func

from sqlalchemy.orm import Mapped,mapped_column, relationship
# imports the Base class from the database file
from app.db.database import Base
# imports date from the datetime
from datetime import datetime



# User details
class User(Base):
    __tablename__="users"
    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    employee_id: Mapped[str] = mapped_column(String(20), unique=True)
    first_name: Mapped[str] = mapped_column(String(50), nullable=True)
    last_name: Mapped[str] = mapped_column(String(50), nullable=True)
    email: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(String(100))
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    created_date: Mapped[datetime] = mapped_column(server_default=func.now())

    # relationship with roles table. 
    role = relationship(
        "Role",
        back_populates= "users"
    )
    
    @property
    def employee_name(self):
        return f"{self.first_name} {self.last_name}"
"""Database configuration using SQLAlchemy 2.x."""
import os

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session

from .config import DATABASE_URL

is_sqlite = DATABASE_URL.startswith("sqlite")

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    future=True,
    connect_args={"check_same_thread": False} if is_sqlite else {},
)

SessionLocal = sessionmaker(
    bind=engine,
    class_=Session,
    autoflush=False,
    autocommit=False,
    future=True,
)

Base = declarative_base()


def get_session() -> Session:
    """Dependency to get a database session."""
    return SessionLocal()


def init_db() -> None:
    """Create all tables (for development)."""
    Base.metadata.create_all(bind=engine)
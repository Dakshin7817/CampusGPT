"""Personal assignment & study task tracker router."""
from datetime import datetime, timezone
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database.connection import get_db
from app.database.models import StudentTask, User
from app.schemas import StudentTaskCreate, StudentTaskOut, StudentTaskUpdate

router = APIRouter(prefix="/api/tasks", tags=["Study Tasks"])


@router.get("", response_model=List[StudentTaskOut])
def list_tasks(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(StudentTask)
        .filter(StudentTask.user_id == user.id)
        .order_by(StudentTask.completed.asc(), StudentTask.created_at.desc())
        .all()
    )


@router.post("", response_model=StudentTaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: StudentTaskCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = StudentTask(
        user_id=user.id,
        title=payload.title.strip(),
        course_code=(payload.course_code or "").strip() or None,
        due_date=(payload.due_date or "").strip() or None,
        priority=payload.priority,
        notes=(payload.notes or "").strip() or None,
        completed=False,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=StudentTaskOut)
def update_task(
    task_id: int,
    payload: StudentTaskUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.query(StudentTask).filter(StudentTask.id == task_id, StudentTask.user_id == user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    if payload.title is not None:
        task.title = payload.title.strip()
    if payload.course_code is not None:
        task.course_code = payload.course_code.strip() or None
    if payload.due_date is not None:
        task.due_date = payload.due_date.strip() or None
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.completed is not None:
        task.completed = payload.completed
    if payload.notes is not None:
        task.notes = payload.notes.strip() or None
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    task = db.query(StudentTask).filter(StudentTask.id == task_id, StudentTask.user_id == user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    db.delete(task)
    db.commit()
    return None

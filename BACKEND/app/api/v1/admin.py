"""Admin dashboard and management endpoints."""
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.core.database import get_db
from app.api.deps import get_current_admin
from app.models.user import User
from app.models.category import Category
from app.models.question import Question
from app.models.interview import InterviewSession, Certificate
from app.models.content import Testimonial, ContactMessage
from app.models.game import Game
from app.schemas.category import CategoryCreate, CategoryRead, CategoryUpdate
from app.schemas.game import GameCreate, GameRead, GameUpdate
from app.schemas.interview import AdminInterviewRead
from app.schemas.question import QuestionCreate, QuestionRead, QuestionUpdate
from app.schemas.user import AdminUserUpdate, UserRead

router = APIRouter()

@router.get("/stats", response_model=Dict[str, Any])
def get_admin_dashboard_stats(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Overview statistics of users, categories, interviews, pass rate, games."""
    total_users = db.query(User).count()
    students_count = db.query(User).filter(User.role == "student").count()
    total_categories = db.query(Category).count()
    total_questions = db.query(Question).count()
    total_interviews = db.query(InterviewSession).count()
    completed_interviews = db.query(InterviewSession).filter(InterviewSession.status == "completed").count()
    total_certificates = db.query(Certificate).count()
    total_games = db.query(Game).count()
    pending_testimonials = db.query(Testimonial).filter(Testimonial.is_approved == False).count()
    unread_messages = db.query(ContactMessage).filter(ContactMessage.is_read == False).count()

    pass_rate = 0.0
    if completed_interviews > 0:
        pass_rate = round((total_certificates / completed_interviews) * 100.0, 1)

    return {
        "total_users": total_users,
        "students_count": students_count,
        "total_categories": total_categories,
        "total_questions": total_questions,
        "total_interviews": total_interviews,
        "completed_interviews": completed_interviews,
        "total_certificates_issued": total_certificates,
        "total_games": total_games,
        "pass_rate_percentage": pass_rate,
        "pending_testimonials": pending_testimonials,
        "unread_contact_messages": unread_messages
    }

@router.get("/users", response_model=List[UserRead])
def admin_list_users(
    skip: int = 0,
    limit: int = 100,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: List users without exposing password hashes."""
    return db.query(User).order_by(User.id.asc()).offset(skip).limit(limit).all()

@router.put("/users/{user_id}", response_model=UserRead)
def admin_update_user(
    user_id: int,
    user_update: AdminUserUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Change user role or access state, while protecting the active admin."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    changes = user_update.model_dump(exclude_unset=True)
    if not changes or any(value is None for value in changes.values()):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Provide a role or active-state change.")

    removes_admin_access = (
        user.role == "admin"
        and (changes.get("role") == "student" or changes.get("is_active") is False)
    )
    if removes_admin_access:
        if user.id == admin.id:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot remove your own admin access.")
        active_admins = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).count()
        if active_admins <= 1:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="The last active admin cannot be disabled or demoted.")

    for field, value in changes.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user

@router.get("/categories", response_model=List[CategoryRead])
def admin_list_categories(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: List active and inactive exam categories."""
    return db.query(Category).order_by(Category.name.asc()).all()

@router.post("/categories", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    category_in: CategoryCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    existing = db.query(Category).filter(
        (Category.name == category_in.name) | (Category.slug == category_in.slug)
    ).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category name or slug already exists.")
    category = Category(**category_in.model_dump())
    db.add(category)
    db.commit()
    db.refresh(category)
    return category

@router.put("/categories/{category_id}", response_model=CategoryRead)
def admin_update_category(
    category_id: int,
    category_update: CategoryUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    category = db.query(Category).filter(Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    changes = category_update.model_dump(exclude_unset=True)
    if "name" in changes and changes["name"] != category.name:
        duplicate = db.query(Category).filter(Category.name == changes["name"], Category.id != category_id).first()
        if duplicate:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category name already exists.")
    for field, value in changes.items():
        setattr(category, field, value)
    db.commit()
    db.refresh(category)
    return category

@router.delete("/categories/{category_id}", response_model=CategoryRead)
def admin_deactivate_category(
    category_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Hide a category without deleting its question or interview history."""
    category = db.query(Category).filter(Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    category.is_active = False
    db.commit()
    db.refresh(category)
    return category

@router.get("/questions", response_model=List[QuestionRead])
def admin_list_questions(
    category_id: Optional[int] = None,
    skip: int = 0,
    limit: int = 200,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Question)
    if category_id is not None:
        query = query.filter(Question.category_id == category_id)
    return query.order_by(Question.category_id.asc(), Question.level.asc(), Question.order_num.asc()).offset(skip).limit(limit).all()

@router.post("/questions", response_model=QuestionRead, status_code=status.HTTP_201_CREATED)
def admin_create_question(
    question_in: QuestionCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    if not db.query(Category).filter(Category.id == question_in.category_id).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    question = Question(**question_in.model_dump())
    db.add(question)
    db.commit()
    db.refresh(question)
    return question

@router.put("/questions/{question_id}", response_model=QuestionRead)
def admin_update_question(
    question_id: int,
    question_update: QuestionUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")
    changes = question_update.model_dump(exclude_unset=True)
    if "category_id" in changes and not db.query(Category).filter(Category.id == changes["category_id"]).first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    for field, value in changes.items():
        setattr(question, field, value)
    db.commit()
    db.refresh(question)
    return question

@router.delete("/questions/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_question(
    question_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    question = db.query(Question).filter(Question.id == question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")
    for answer in question.answers:
        answer.question_id = None
    db.delete(question)
    db.commit()
    return None

@router.get("/interviews", response_model=List[AdminInterviewRead])
def admin_list_interviews(
    skip: int = 0,
    limit: int = 100,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    sessions = (
        db.query(InterviewSession)
        .options(joinedload(InterviewSession.user), joinedload(InterviewSession.category))
        .order_by(InterviewSession.started_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return [
        {
            "id": session.id,
            "user_id": session.user_id,
            "user_name": session.user.full_name,
            "user_email": session.user.email,
            "category_id": session.category_id,
            "category_name": session.category.name if session.category else None,
            "level": session.level,
            "interview_type": session.interview_type,
            "status": session.status,
            "score": session.score,
            "content_score": session.content_score,
            "delivery_score": session.delivery_score,
            "started_at": session.started_at,
            "completed_at": session.completed_at
        }
        for session in sessions
    ]

@router.get("/games", response_model=List[GameRead])
def admin_list_games(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Include inactive games so they can be managed."""
    return db.query(Game).order_by(Game.created_at.desc()).all()

@router.post("/games", response_model=GameRead, status_code=status.HTTP_201_CREATED)
def admin_create_game(
    game_in: GameCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Create new quiz, puzzle, or chess challenge."""
    if game_in.category_id:
        category = db.query(Category).filter(Category.id == game_in.category_id).first()
        if not category:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    game = Game(**game_in.model_dump())
    db.add(game)
    db.commit()
    db.refresh(game)
    return game

@router.put("/games/{game_id}", response_model=GameRead)
def admin_update_game(
    game_id: int,
    game_update: GameUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    game = db.query(Game).filter(Game.id == game_id).first()
    if not game:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Game not found.")
    changes = game_update.model_dump(exclude_unset=True)
    if changes.get("category_id"):
        category = db.query(Category).filter(Category.id == changes["category_id"]).first()
        if not category:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    for field, value in changes.items():
        setattr(game, field, value)
    db.commit()
    db.refresh(game)
    return game

@router.delete("/games/{game_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_game(
    game_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """Admin: Remove a game/quiz from the platform."""
    game = db.query(Game).filter(Game.id == game_id).first()
    if not game:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Game not found.")
    db.delete(game)
    db.commit()
    return None

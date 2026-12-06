"""Integration tests for Phase 5: Games, quizzes, puzzles, chess, and XP rewards."""
import json
import uuid
import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.database import SessionLocal
from app.core.seed import seed_database
from app.models.game import Game
from app.models.user import User
from app.models.category import Category

def test_games_module():
    print("\n--- [STEP 1] Running Seed Script for Games ---", flush=True)
    seed_database()

    db = SessionLocal()
    games_count = db.query(Game).count()
    db.close()
    print(f"    -> Seeded Games count: {games_count} (Expected >= 3)", flush=True)
    assert games_count >= 3

    with TestClient(app) as client:
        # Admin routes require explicit authentication; public registration cannot grant admin.
        anonymous_stats = client.get("/api/v1/admin/stats")
        assert anonymous_stats.status_code == 401
        role_escalation = client.post(
            "/api/v1/auth/register",
            json={
                "email": "role-escalation@example.com",
                "password": "PracticePass123!",
                "full_name": "Role Escalation Test",
                "role": "admin"
            }
        )
        assert role_escalation.status_code == 422

        # Admin login
        admin_login = client.post(
            "/api/v1/auth/login",
            json={"email": "admin@mockinterview.local", "password": "AdminSecret123!"}
        )
        assert admin_login.status_code == 200
        assert admin_login.json()["user"]["role"] == "admin"
        admin_token = admin_login.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {admin_token}"}
        admin_user = admin_login.json()["user"]

        # Admin controls are protected and return only public user fields.
        admin_users = client.get("/api/v1/admin/users", headers=admin_headers)
        assert admin_users.status_code == 200
        assert admin_users.json()
        assert all("hashed_password" not in user for user in admin_users.json())
        assert client.get("/api/v1/admin/interviews", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/admin/categories", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/admin/questions", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/admin/games", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/faqs/all", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/testimonials/all", headers=admin_headers).status_code == 200
        assert client.get("/api/v1/contact/", headers=admin_headers).status_code == 200
        assert client.put(
            f"/api/v1/admin/users/{admin_user['id']}",
            json={"role": "student"},
            headers=admin_headers
        ).status_code == 400
        assert client.get("/api/v1/admin/users").status_code == 401
        assert client.post(
            "/api/v1/categories/",
            json={"name": "Unauthorized", "slug": "unauthorized"}
        ).status_code == 401
        assert client.post(
            "/api/v1/questions/",
            json={"category_id": 1, "level": "easy", "text": "Unauthorized", "order_num": 1}
        ).status_code == 401

        control_slug = f"admin-control-{uuid.uuid4().hex[:10]}"
        category_response = client.post(
            "/api/v1/admin/categories",
            json={
                "name": f"Admin Control {control_slug}",
                "slug": control_slug,
                "description": "Temporary integration-test category",
                "icon": "A",
                "is_active": True
            },
            headers=admin_headers
        )
        assert category_response.status_code == 201
        category_id = category_response.json()["id"]
        category_update = client.put(
            f"/api/v1/admin/categories/{category_id}",
            json={"description": "Updated test category"},
            headers=admin_headers
        )
        assert category_update.status_code == 200
        assert category_update.json()["description"] == "Updated test category"

        question_response = client.post(
            "/api/v1/admin/questions",
            json={
                "category_id": category_id,
                "level": "easy",
                "text": "Temporary admin question?",
                "expected_points": "test, control",
                "sample_answer": "Temporary answer",
                "order_num": 1
            },
            headers=admin_headers
        )
        assert question_response.status_code == 201
        question_id = question_response.json()["id"]
        question_update = client.put(
            f"/api/v1/admin/questions/{question_id}",
            json={"text": "Updated temporary question?"},
            headers=admin_headers
        )
        assert question_update.status_code == 200
        assert question_update.json()["text"] == "Updated temporary question?"
        assert client.delete(
            f"/api/v1/admin/questions/{question_id}",
            headers=admin_headers
        ).status_code == 204

        faq_response = client.post(
            "/api/v1/faqs/",
            json={
                "question": "Temporary admin FAQ?",
                "answer": "Temporary answer",
                "category": "Admin tests",
                "order_num": 999,
                "is_active": True
            },
            headers=admin_headers
        )
        assert faq_response.status_code == 201
        faq_id = faq_response.json()["id"]
        assert client.put(
            f"/api/v1/faqs/{faq_id}",
            json={"is_active": False},
            headers=admin_headers
        ).status_code == 200
        assert client.delete(f"/api/v1/faqs/{faq_id}", headers=admin_headers).status_code == 204

        cleanup_db = SessionLocal()
        try:
            temporary_category = cleanup_db.query(Category).filter(Category.id == category_id).first()
            if temporary_category:
                cleanup_db.delete(temporary_category)
                cleanup_db.commit()
        finally:
            cleanup_db.close()

        # Student login
        student_login = client.post(
            "/api/v1/auth/login",
            json={"email": "student@mockinterview.local", "password": "StudentPass123!"}
        )
        assert student_login.status_code == 200
        student_token = student_login.json()["access_token"]
        student_headers = {"Authorization": f"Bearer {student_token}"}
        prev_xp = student_login.json()["user"]["xp"]

        student_id = student_login.json()["user"]["id"]
        promoted_student = client.put(
            f"/api/v1/admin/users/{student_id}",
            json={"role": "admin"},
            headers=admin_headers
        )
        assert promoted_student.status_code == 200
        assert promoted_student.json()["role"] == "admin"
        restored_student = client.put(
            f"/api/v1/admin/users/{student_id}",
            json={"role": "student"},
            headers=admin_headers
        )
        assert restored_student.status_code == 200
        assert restored_student.json()["role"] == "student"

        print("\n--- [STEP 2] Testing GET /api/v1/games with filtering ---", flush=True)
        # List all games
        all_games = client.get("/api/v1/games/").json()
        assert len(all_games) >= 3
        types = {g["game_type"] for g in all_games}
        assert "quiz" in types
        assert "puzzle" in types
        assert "chess" in types
        print(f"    -> Verified available game types: {types}", flush=True)

        # Filter by quiz
        quizzes = client.get("/api/v1/games/?game_type=quiz").json()
        assert all(g["game_type"] == "quiz" for g in quizzes)
        assert len(quizzes) >= 1
        print("    -> Quiz filtering verified.", flush=True)

        # Filter by chess
        chess_puzzles = client.get("/api/v1/games/?game_type=chess").json()
        assert all(g["game_type"] == "chess" for g in chess_puzzles)
        assert len(chess_puzzles) >= 1
        chess_id = chess_puzzles[0]["id"]
        print("    -> Chess filtering verified.", flush=True)

        print("\n--- [STEP 3] Testing Game Completion & XP Reward ---", flush=True)
        complete_res = client.post(f"/api/v1/games/{chess_id}/complete", headers=student_headers)
        assert complete_res.status_code == 200
        comp_data = complete_res.json()
        reward = comp_data["xp_awarded"]
        assert reward == chess_puzzles[0]["xp_reward"]
        assert comp_data["total_xp"] == prev_xp + reward
        print(f"    -> Game completed! Awarded {reward} XP. New Total XP: {comp_data['total_xp']}", flush=True)

        print("\n--- [STEP 4] Testing Admin Games CRUD & RBAC Guard ---", flush=True)
        # 1. Student attempting to create game -> 403 Forbidden
        student_create = client.post(
            "/api/v1/admin/games",
            json={
                "title": "Unauthorized Game",
                "game_type": "quiz",
                "config_json": "{}",
                "xp_reward": 50
            },
            headers=student_headers
        )
        assert student_create.status_code == 403
        print("    -> RBAC Guard: Student correctly denied from creating games (403).", flush=True)

        # 2. Admin creating game -> 201 Created
        admin_create = client.post(
            "/api/v1/admin/games",
            json={
                "title": "New Constable Law Quiz",
                "game_type": "quiz",
                "config_json": json.dumps({"questions": [{"prompt": "Test?", "options": ["A", "B"], "correct_index": 0}]}),
                "xp_reward": 60
            },
            headers=admin_headers
        )
        assert admin_create.status_code == 201
        created_game_id = admin_create.json()["id"]
        print(f"    -> Admin successfully created new game with ID {created_game_id}.", flush=True)
        game_update = client.put(
            f"/api/v1/admin/games/{created_game_id}",
            json={"is_active": False},
            headers=admin_headers
        )
        assert game_update.status_code == 200
        assert game_update.json()["is_active"] is False
        game_restore = client.put(
            f"/api/v1/admin/games/{created_game_id}",
            json={"is_active": True},
            headers=admin_headers
        )
        assert game_restore.status_code == 200

        # 3. Admin deleting game -> 204 No Content
        del_res = client.delete(f"/api/v1/admin/games/{created_game_id}", headers=admin_headers)
        assert del_res.status_code == 204

        # 4. Confirm deleted
        get_deleted = client.get(f"/api/v1/games/{created_game_id}")
        assert get_deleted.status_code == 404
        print("    -> Admin successfully deleted game (verified 404).", flush=True)

        cleanup_db = SessionLocal()
        try:
            student_record = cleanup_db.query(User).filter(User.id == student_id).first()
            if student_record:
                student_record.xp = prev_xp
                cleanup_db.commit()
        finally:
            cleanup_db.close()

if __name__ == "__main__":
    test_games_module()

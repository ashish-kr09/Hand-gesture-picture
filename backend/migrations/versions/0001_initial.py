"""initial schema: users, selfies, gesture_samples, gesture_models, events"""
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table("users",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("email", sa.String, unique=True, nullable=False),
        sa.Column("name", sa.String, default=""),
        sa.Column("hashed_password", sa.String, nullable=False),
        sa.Column("is_active", sa.Boolean, default=True),
        sa.Column("created_at", sa.DateTime(timezone=True)),
        sa.Column("settings_json", sa.JSON, default=dict))
    op.create_table("selfies",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("user_id", sa.String, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("filename", sa.String, nullable=False),
        sa.Column("thumb_filename", sa.String, default=""),
        sa.Column("filter_name", sa.String, default="Original"),
        sa.Column("gesture_used", sa.String, default=""),
        sa.Column("favourite", sa.Boolean, default=False),
        sa.Column("enhanced", sa.Boolean, default=False),
        sa.Column("share_token", sa.String, unique=True),
        sa.Column("share_expires_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True)))
    op.create_table("gesture_samples",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.String, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("label", sa.String, nullable=False),
        sa.Column("landmarks", sa.JSON, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True)))
    op.create_table("gesture_models",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("user_id", sa.String, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("model_type", sa.String, default="mlp"),
        sa.Column("accuracy", sa.Float, default=0.0),
        sa.Column("labels", sa.JSON, default=list),
        sa.Column("confusion_matrix", sa.JSON, default=list),
        sa.Column("n_samples", sa.Integer, default=0),
        sa.Column("path", sa.String, default=""),
        sa.Column("onnx_path", sa.String, default=""),
        sa.Column("created_at", sa.DateTime(timezone=True)))
    op.create_table("events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.String, sa.ForeignKey("users.id")),
        sa.Column("type", sa.String, nullable=False),
        sa.Column("meta", sa.JSON, default=dict),
        sa.Column("created_at", sa.DateTime(timezone=True)))


def downgrade():
    for t in ["events", "gesture_models", "gesture_samples", "selfies", "users"]:
        op.drop_table(t)

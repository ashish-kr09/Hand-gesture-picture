"""Storage abstraction: local disk today, S3 by flipping STORAGE_BACKEND=s3."""
import os
from pathlib import Path
from .config import get_settings


class Storage:
    def __init__(self):
        self.s = get_settings()
        self.backend = self.s.storage_backend.lower()
        if self.backend == "local":
            Path(self.s.upload_dir).mkdir(parents=True, exist_ok=True)

    # -- local helpers -------------------------------------------------
    def _local_path(self, key: str) -> Path:
        p = Path(self.s.upload_dir) / key
        p.parent.mkdir(parents=True, exist_ok=True)
        return p

    def save(self, key: str, data: bytes) -> str:
        if self.backend == "s3":
            import boto3
            boto3.client("s3", aws_access_key_id=self.s.aws_access_key_id or None,
                         aws_secret_access_key=self.s.aws_secret_access_key or None,
                         region_name=self.s.aws_region).put_object(Bucket=self.s.s3_bucket, Key=key, Body=data)
            return f"https://{self.s.s3_bucket}.s3.{self.s.aws_region}.amazonaws.com/{key}"
        self._local_path(key).write_bytes(data)
        return f"/uploads/{key}"

    def read(self, key: str) -> bytes:
        if self.backend == "s3":
            import boto3
            obj = boto3.client("s3", aws_access_key_id=self.s.aws_access_key_id or None,
                               aws_secret_access_key=self.s.aws_secret_access_key or None,
                               region_name=self.s.aws_region).get_object(Bucket=self.s.s3_bucket, Key=key)
            return obj["Body"].read()
        return self._local_path(key).read_bytes()

    def delete(self, key: str) -> None:
        try:
            if self.backend == "s3":
                import boto3
                boto3.client("s3", aws_access_key_id=self.s.aws_access_key_id or None,
                             aws_secret_access_key=self.s.aws_secret_access_key or None,
                             region_name=self.s.aws_region).delete_object(Bucket=self.s.s3_bucket, Key=key)
            else:
                p = self._local_path(key)
                if p.exists():
                    p.unlink()
        except Exception:
            pass

    def url_for(self, key: str) -> str:
        if not key:
            return ""
        if self.backend == "s3":
            return f"https://{self.s.s3_bucket}.s3.{self.s.aws_region}.amazonaws.com/{key}"
        return f"/uploads/{key}"


storage = Storage()

-- Add Recycle Bin functionality to deployment_templates
-- Run this migration to enable soft delete feature

-- Add deleted_at column for soft delete
ALTER TABLE deployment_templates
ADD COLUMN deleted_at TIMESTAMP NULL DEFAULT NULL,
ADD COLUMN deleted_by INT NULL DEFAULT NULL,
ADD INDEX idx_template_deleted (deleted_at);

-- Note: If columns already exist, you may see an error - that's OK
-- Views should use: WHERE deleted_at IS NULL to exclude deleted items

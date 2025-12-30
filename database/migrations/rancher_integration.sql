-- Rancher Integration Migration
-- Run: mysql -u root -p'password' database_name < database/migrations/rancher_integration.sql

-- Add rancher_cluster_id to kube_clusters
ALTER TABLE kube_clusters
ADD COLUMN rancher_cluster_id VARCHAR(100) NULL,
ADD COLUMN kubernetes_version VARCHAR(50) NULL,
ADD COLUMN node_count INT DEFAULT 0,
ADD INDEX idx_rancher_cluster_id (rancher_cluster_id);

-- Add api_token column to kube_integrations
ALTER TABLE kube_integrations
ADD COLUMN api_token TEXT NULL AFTER api_url;

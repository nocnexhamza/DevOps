/**
 * EKS Service
 * Manages AWS EKS clusters, node groups, and addons
 */

const {
    EKSClient,
    ListClustersCommand,
    DescribeClusterCommand,
    CreateClusterCommand,
    DeleteClusterCommand,
    ListNodegroupsCommand,
    DescribeNodegroupCommand,
    CreateNodegroupCommand,
    DeleteNodegroupCommand,
    UpdateNodegroupConfigCommand,
    ListAddonsCommand,
    DescribeAddonCommand,
    CreateAddonCommand,
    DeleteAddonCommand,
    DescribeAddonVersionsCommand
} = require('@aws-sdk/client-eks');

const {
    EC2Client,
    DescribeVpcsCommand,
    DescribeSubnetsCommand,
    DescribeSecurityGroupsCommand
} = require('@aws-sdk/client-ec2');

const db = require('../config/database');
const awsService = require('./awsService');

class EKSService {
    /**
     * Get EKS client for a credential
     */
    static async getEKSClient(credentialId, region) {
        const config = await awsService.getClientConfig(credentialId, region);
        return new EKSClient(config);
    }

    /**
     * Get EC2 client for a credential
     */
    static async getEC2Client(credentialId, region) {
        const config = await awsService.getClientConfig(credentialId, region);
        return new EC2Client(config);
    }

    // ==================== CLUSTER OPERATIONS ====================

    /**
     * List all EKS clusters in a region
     */
    static async listClusters(credentialId, region) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new ListClustersCommand({});
            const response = await client.send(command);

            return {
                success: true,
                data: response.clusters || []
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Describe a specific cluster
     */
    static async describeCluster(credentialId, region, clusterName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new DescribeClusterCommand({ name: clusterName });
            const response = await client.send(command);

            return {
                success: true,
                data: response.cluster
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create a new EKS cluster
     */
    static async createCluster(credentialId, region, clusterConfig) {
        try {
            const client = await this.getEKSClient(credentialId, region);

            const params = {
                name: clusterConfig.name,
                version: clusterConfig.version || '1.30',
                roleArn: clusterConfig.roleArn,
                resourcesVpcConfig: {
                    subnetIds: clusterConfig.subnetIds,
                    securityGroupIds: clusterConfig.securityGroupIds || [],
                    endpointPublicAccess: clusterConfig.endpointPublicAccess !== false,
                    endpointPrivateAccess: clusterConfig.endpointPrivateAccess || false
                },
                tags: clusterConfig.tags || {}
            };

            if (clusterConfig.logging) {
                params.logging = {
                    clusterLogging: [{
                        types: clusterConfig.loggingTypes || ['api', 'audit', 'authenticator'],
                        enabled: true
                    }]
                };
            }

            const command = new CreateClusterCommand(params);
            const response = await client.send(command);

            // Save to database
            await this.saveClusterToDb(credentialId, region, response.cluster);

            return {
                success: true,
                data: response.cluster,
                message: 'Cluster creation initiated. This may take 10-15 minutes.'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete an EKS cluster
     */
    static async deleteCluster(credentialId, region, clusterName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new DeleteClusterCommand({ name: clusterName });
            await client.send(command);

            // Update database
            await db.query(`
                UPDATE eks_clusters SET status = 'DELETING'
                WHERE cluster_name = ? AND region = ?
            `, [clusterName, region]);

            return {
                success: true,
                message: 'Cluster deletion initiated'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Save cluster to database
     */
    static async saveClusterToDb(credentialId, region, cluster) {
        try {
            await db.query(`
                INSERT INTO eks_clusters
                (aws_credential_id, cluster_name, cluster_arn, region, kubernetes_version,
                 platform_version, status, vpc_id, subnet_ids, security_group_ids,
                 cluster_security_group_id, endpoint, endpoint_public_access,
                 endpoint_private_access, certificate_authority, role_arn, created_at_aws)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    status = VALUES(status),
                    kubernetes_version = VALUES(kubernetes_version),
                    platform_version = VALUES(platform_version),
                    endpoint = VALUES(endpoint),
                    updated_at = NOW()
            `, [
                credentialId,
                cluster.name,
                cluster.arn,
                region,
                cluster.version,
                cluster.platformVersion,
                cluster.status,
                cluster.resourcesVpcConfig?.vpcId,
                JSON.stringify(cluster.resourcesVpcConfig?.subnetIds || []),
                JSON.stringify(cluster.resourcesVpcConfig?.securityGroupIds || []),
                cluster.resourcesVpcConfig?.clusterSecurityGroupId,
                cluster.endpoint,
                cluster.resourcesVpcConfig?.endpointPublicAccess,
                cluster.resourcesVpcConfig?.endpointPrivateAccess,
                cluster.certificateAuthority?.data,
                cluster.roleArn,
                cluster.createdAt
            ]);

            return { success: true };
        } catch (error) {
            console.error('Error saving cluster to DB:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Sync clusters from AWS to database
     */
    static async syncClusters(credentialId, region) {
        try {
            const listResult = await this.listClusters(credentialId, region);
            if (!listResult.success) {
                return listResult;
            }

            const clusters = [];
            for (const clusterName of listResult.data) {
                const descResult = await this.describeCluster(credentialId, region, clusterName);
                if (descResult.success) {
                    await this.saveClusterToDb(credentialId, region, descResult.data);
                    clusters.push(descResult.data);
                }
            }

            return { success: true, data: clusters };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get clusters from database
     */
    static async getClustersFromDb(credentialId = null) {
        try {
            let query = `
                SELECT c.*, a.name as credential_name
                FROM eks_clusters c
                LEFT JOIN aws_credentials a ON c.aws_credential_id = a.id
            `;
            const params = [];

            if (credentialId) {
                query += ' WHERE c.aws_credential_id = ?';
                params.push(credentialId);
            }

            query += ' ORDER BY c.created_at DESC';

            const [rows] = await db.query(query, params);
            return { success: true, data: rows };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== NODE GROUP OPERATIONS ====================

    /**
     * List node groups for a cluster
     */
    static async listNodeGroups(credentialId, region, clusterName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new ListNodegroupsCommand({ clusterName });
            const response = await client.send(command);

            return {
                success: true,
                data: response.nodegroups || []
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Describe a node group
     */
    static async describeNodeGroup(credentialId, region, clusterName, nodegroupName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new DescribeNodegroupCommand({
                clusterName,
                nodegroupName
            });
            const response = await client.send(command);

            return {
                success: true,
                data: response.nodegroup
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create a node group
     */
    static async createNodeGroup(credentialId, region, clusterName, nodeGroupConfig) {
        try {
            const client = await this.getEKSClient(credentialId, region);

            const params = {
                clusterName,
                nodegroupName: nodeGroupConfig.name,
                nodeRole: nodeGroupConfig.nodeRoleArn,
                subnets: nodeGroupConfig.subnetIds,
                scalingConfig: {
                    desiredSize: nodeGroupConfig.desiredSize || 2,
                    minSize: nodeGroupConfig.minSize || 1,
                    maxSize: nodeGroupConfig.maxSize || 5
                },
                instanceTypes: nodeGroupConfig.instanceTypes || ['t3.medium'],
                amiType: nodeGroupConfig.amiType || 'AL2_x86_64',
                capacityType: nodeGroupConfig.capacityType || 'ON_DEMAND',
                diskSize: nodeGroupConfig.diskSize || 20,
                labels: nodeGroupConfig.labels || {},
                tags: nodeGroupConfig.tags || {}
            };

            if (nodeGroupConfig.taints) {
                params.taints = nodeGroupConfig.taints;
            }

            const command = new CreateNodegroupCommand(params);
            const response = await client.send(command);

            // Save to database
            await this.saveNodeGroupToDb(clusterName, response.nodegroup);

            return {
                success: true,
                data: response.nodegroup,
                message: 'Node group creation initiated. This may take 5-10 minutes.'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Scale a node group
     */
    static async scaleNodeGroup(credentialId, region, clusterName, nodegroupName, scalingConfig) {
        try {
            const client = await this.getEKSClient(credentialId, region);

            const command = new UpdateNodegroupConfigCommand({
                clusterName,
                nodegroupName,
                scalingConfig: {
                    desiredSize: scalingConfig.desiredSize,
                    minSize: scalingConfig.minSize,
                    maxSize: scalingConfig.maxSize
                }
            });

            const response = await client.send(command);

            return {
                success: true,
                data: response.update,
                message: 'Node group scaling initiated'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Delete a node group
     */
    static async deleteNodeGroup(credentialId, region, clusterName, nodegroupName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new DeleteNodegroupCommand({
                clusterName,
                nodegroupName
            });
            await client.send(command);

            return {
                success: true,
                message: 'Node group deletion initiated'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Save node group to database
     */
    static async saveNodeGroupToDb(clusterName, nodegroup) {
        try {
            // Get cluster ID
            const [clusters] = await db.query(
                'SELECT id FROM eks_clusters WHERE cluster_name = ? LIMIT 1',
                [clusterName]
            );

            if (clusters.length === 0) return;

            await db.query(`
                INSERT INTO eks_node_groups
                (eks_cluster_id, nodegroup_name, nodegroup_arn, status, desired_size,
                 min_size, max_size, instance_types, capacity_type, disk_size, ami_type,
                 subnet_ids, node_role_arn, labels, taints, created_at_aws)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    status = VALUES(status),
                    desired_size = VALUES(desired_size),
                    min_size = VALUES(min_size),
                    max_size = VALUES(max_size),
                    updated_at = NOW()
            `, [
                clusters[0].id,
                nodegroup.nodegroupName,
                nodegroup.nodegroupArn,
                nodegroup.status,
                nodegroup.scalingConfig?.desiredSize,
                nodegroup.scalingConfig?.minSize,
                nodegroup.scalingConfig?.maxSize,
                JSON.stringify(nodegroup.instanceTypes || []),
                nodegroup.capacityType,
                nodegroup.diskSize,
                nodegroup.amiType,
                JSON.stringify(nodegroup.subnets || []),
                nodegroup.nodeRole,
                JSON.stringify(nodegroup.labels || {}),
                JSON.stringify(nodegroup.taints || []),
                nodegroup.createdAt
            ]);

            return { success: true };
        } catch (error) {
            console.error('Error saving node group to DB:', error);
            return { success: false, error: error.message };
        }
    }

    // ==================== ADDON OPERATIONS ====================

    /**
     * List available addons
     */
    static async listAvailableAddons(credentialId, region, kubernetesVersion = '1.30') {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new DescribeAddonVersionsCommand({
                kubernetesVersion
            });
            const response = await client.send(command);

            return {
                success: true,
                data: response.addons || []
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * List installed addons
     */
    static async listAddons(credentialId, region, clusterName) {
        try {
            const client = await this.getEKSClient(credentialId, region);
            const command = new ListAddonsCommand({ clusterName });
            const response = await client.send(command);

            return {
                success: true,
                data: response.addons || []
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Create addon
     */
    static async createAddon(credentialId, region, clusterName, addonName, addonVersion = null) {
        try {
            const client = await this.getEKSClient(credentialId, region);

            const params = {
                clusterName,
                addonName,
                resolveConflicts: 'OVERWRITE'
            };

            if (addonVersion) {
                params.addonVersion = addonVersion;
            }

            const command = new CreateAddonCommand(params);
            const response = await client.send(command);

            return {
                success: true,
                data: response.addon
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== VPC/NETWORKING ====================

    /**
     * Get VPCs in a region
     */
    static async getVPCs(credentialId, region) {
        try {
            const client = await this.getEC2Client(credentialId, region);
            const command = new DescribeVpcsCommand({});
            const response = await client.send(command);

            const vpcs = response.Vpcs.map(vpc => ({
                vpcId: vpc.VpcId,
                cidrBlock: vpc.CidrBlock,
                isDefault: vpc.IsDefault,
                state: vpc.State,
                name: vpc.Tags?.find(t => t.Key === 'Name')?.Value || vpc.VpcId
            }));

            return { success: true, data: vpcs };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get Subnets in a VPC
     */
    static async getSubnets(credentialId, region, vpcId = null) {
        try {
            const client = await this.getEC2Client(credentialId, region);

            const params = {};
            if (vpcId) {
                params.Filters = [{ Name: 'vpc-id', Values: [vpcId] }];
            }

            const command = new DescribeSubnetsCommand(params);
            const response = await client.send(command);

            const subnets = response.Subnets.map(subnet => ({
                subnetId: subnet.SubnetId,
                vpcId: subnet.VpcId,
                cidrBlock: subnet.CidrBlock,
                availabilityZone: subnet.AvailabilityZone,
                availableIpAddressCount: subnet.AvailableIpAddressCount,
                mapPublicIpOnLaunch: subnet.MapPublicIpOnLaunch,
                name: subnet.Tags?.find(t => t.Key === 'Name')?.Value || subnet.SubnetId
            }));

            return { success: true, data: subnets };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    /**
     * Get Security Groups
     */
    static async getSecurityGroups(credentialId, region, vpcId = null) {
        try {
            const client = await this.getEC2Client(credentialId, region);

            const params = {};
            if (vpcId) {
                params.Filters = [{ Name: 'vpc-id', Values: [vpcId] }];
            }

            const command = new DescribeSecurityGroupsCommand(params);
            const response = await client.send(command);

            const securityGroups = response.SecurityGroups.map(sg => ({
                groupId: sg.GroupId,
                groupName: sg.GroupName,
                description: sg.Description,
                vpcId: sg.VpcId
            }));

            return { success: true, data: securityGroups };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // ==================== KUBERNETES VERSIONS ====================

    /**
     * Get supported Kubernetes versions
     */
    static async getKubernetesVersions() {
        try {
            const [rows] = await db.query(`
                SELECT version, is_default, is_deprecated, end_of_support
                FROM eks_kubernetes_versions
                WHERE is_deprecated = FALSE
                ORDER BY version DESC
            `);
            return { success: true, data: rows };
        } catch (error) {
            // Return hardcoded versions as fallback
            return {
                success: true,
                data: [
                    { version: '1.31', is_default: false },
                    { version: '1.30', is_default: true },
                    { version: '1.29', is_default: false },
                    { version: '1.28', is_default: false }
                ]
            };
        }
    }

    /**
     * Get recommended instance types
     */
    static async getInstanceTypes() {
        try {
            const [rows] = await db.query(`
                SELECT instance_type, category, vcpu, memory_gb, network_performance, is_recommended
                FROM ec2_instance_types
                ORDER BY is_recommended DESC, category, vcpu
            `);
            return { success: true, data: rows };
        } catch (error) {
            // Return hardcoded types as fallback
            return {
                success: true,
                data: [
                    { instance_type: 't3.medium', category: 'General Purpose', vcpu: 2, memory_gb: 4, is_recommended: true },
                    { instance_type: 't3.large', category: 'General Purpose', vcpu: 2, memory_gb: 8, is_recommended: true },
                    { instance_type: 'm5.large', category: 'General Purpose', vcpu: 2, memory_gb: 8, is_recommended: true },
                    { instance_type: 'm5.xlarge', category: 'General Purpose', vcpu: 4, memory_gb: 16, is_recommended: true }
                ]
            };
        }
    }
}

module.exports = EKSService;

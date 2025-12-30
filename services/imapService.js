const Imap = require('imap');
const { simpleParser } = require('mailparser');
const pool = require('../config/database');

class ImapService {
    constructor(config = {}) {
        this.config = {
            user: config.user || process.env.IMAP_USER,
            password: config.password || process.env.IMAP_PASS,
            host: config.host || process.env.IMAP_HOST || 'imappro.zoho.com',
            port: config.port || parseInt(process.env.IMAP_PORT) || 993,
            tls: true,
            tlsOptions: { rejectUnauthorized: false }
        };
        this.imap = null;
    }

    connect() {
        return new Promise((resolve, reject) => {
            this.imap = new Imap(this.config);

            this.imap.once('ready', () => {
                console.log('IMAP connected successfully');
                resolve();
            });

            this.imap.once('error', (err) => {
                console.error('IMAP connection error:', err);
                reject(err);
            });

            this.imap.once('end', () => {
                console.log('IMAP connection ended');
            });

            this.imap.connect();
        });
    }

    disconnect() {
        if (this.imap) {
            this.imap.end();
        }
    }

    openMailbox(mailbox = 'INBOX', readOnly = false) {
        return new Promise((resolve, reject) => {
            this.imap.openBox(mailbox, readOnly, (err, box) => {
                if (err) reject(err);
                else resolve(box);
            });
        });
    }

    searchEmails(criteria = ['UNSEEN']) {
        return new Promise((resolve, reject) => {
            this.imap.search(criteria, (err, results) => {
                if (err) reject(err);
                else resolve(results || []);
            });
        });
    }

    async fetchEmail(uid) {
        return new Promise((resolve, reject) => {
            const fetch = this.imap.fetch(uid, {
                bodies: '',
                struct: true
            });

            fetch.on('message', (msg) => {
                let buffer = '';

                msg.on('body', (stream) => {
                    stream.on('data', (chunk) => {
                        buffer += chunk.toString('utf8');
                    });
                });

                msg.once('attributes', (attrs) => {
                    msg.attrs = attrs;
                });

                msg.once('end', async () => {
                    try {
                        const parsed = await simpleParser(buffer);
                        resolve({
                            uid: uid,
                            messageId: parsed.messageId,
                            from: parsed.from,
                            to: parsed.to,
                            subject: parsed.subject,
                            text: parsed.text,
                            html: parsed.html,
                            date: parsed.date,
                            inReplyTo: parsed.inReplyTo,
                            references: parsed.references,
                            attachments: parsed.attachments || []
                        });
                    } catch (err) {
                        reject(err);
                    }
                });
            });

            fetch.once('error', reject);
        });
    }

    markAsSeen(uid) {
        return new Promise((resolve, reject) => {
            this.imap.addFlags(uid, ['\\Seen'], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    }

    async isEmailProcessed(emailAccount, uid) {
        const [rows] = await pool.query(
            'SELECT id FROM email_fetch_log WHERE email_account = ? AND email_uid = ?',
            [emailAccount, uid]
        );
        return rows.length > 0;
    }

    async logEmailProcessed(emailAccount, uid, messageId, status = 'processed', errorMessage = null) {
        await pool.query(
            `INSERT INTO email_fetch_log (email_account, email_uid, email_message_id, status, error_message)
             VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE status = VALUES(status), error_message = VALUES(error_message)`,
            [emailAccount, uid, messageId, status, errorMessage]
        );
    }

    generateTicketNumber() {
        const timestamp = Date.now().toString(36).toUpperCase();
        const random = Math.random().toString(36).substring(2, 6).toUpperCase();
        return `TKT-${timestamp}-${random}`;
    }

    async findExistingTicket(emailThreadId, fromEmail) {
        if (emailThreadId) {
            const [rows] = await pool.query(
                'SELECT id, ticket_number FROM tickets WHERE email_thread_id = ? LIMIT 1',
                [emailThreadId]
            );
            if (rows.length > 0) return rows[0];
        }
        return null;
    }

    async getDepartmentByEmail(email) {
        const [rows] = await pool.query(
            'SELECT * FROM departments WHERE email = ? AND is_active = TRUE LIMIT 1',
            [email]
        );
        return rows.length > 0 ? rows[0] : null;
    }

    async findUserByEmail(email) {
        const [rows] = await pool.query(
            'SELECT id, name, email FROM users WHERE email = ? LIMIT 1',
            [email]
        );
        return rows.length > 0 ? rows[0] : null;
    }

    async createTicket(emailData, department) {
        const ticketNumber = this.generateTicketNumber();
        const fromEmail = emailData.from?.value?.[0]?.address || emailData.from?.text;
        const fromName = emailData.from?.value?.[0]?.name || fromEmail;

        // Check if sender is an existing user
        const user = await this.findUserByEmail(fromEmail);

        // Use messageId as thread ID for new tickets
        const threadId = emailData.messageId;

        const [result] = await pool.query(
            `INSERT INTO tickets
             (ticket_number, department_id, user_id, subject, from_email, from_name, email_message_id, email_thread_id, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
            [
                ticketNumber,
                department.id,
                user?.id || null,
                emailData.subject || '(No Subject)',
                fromEmail,
                fromName,
                emailData.messageId,
                threadId
            ]
        );

        const ticketId = result.insertId;

        // Add the initial message
        await this.addTicketMessage(ticketId, emailData, 'customer');

        console.log(`Created ticket ${ticketNumber} from ${fromEmail}`);
        return { ticketId, ticketNumber };
    }

    async addTicketMessage(ticketId, emailData, senderType = 'customer') {
        const fromEmail = emailData.from?.value?.[0]?.address || emailData.from?.text;
        const fromName = emailData.from?.value?.[0]?.name || fromEmail;

        // Handle attachments
        const attachments = emailData.attachments?.map(att => ({
            filename: att.filename,
            contentType: att.contentType,
            size: att.size
        })) || [];

        await pool.query(
            `INSERT INTO ticket_messages
             (ticket_id, sender_type, sender_email, sender_name, message, message_html, email_message_id, attachments)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                ticketId,
                senderType,
                fromEmail,
                fromName,
                emailData.text || '',
                emailData.html || null,
                emailData.messageId,
                JSON.stringify(attachments)
            ]
        );

        // Update ticket last_reply_at
        await pool.query(
            'UPDATE tickets SET last_reply_at = NOW(), status = ? WHERE id = ?',
            [senderType === 'customer' ? 'awaiting_reply' : 'in_progress', ticketId]
        );
    }

    async processEmail(email, department) {
        const fromEmail = email.from?.value?.[0]?.address || email.from?.text;

        // Check if this is a reply to an existing ticket
        let threadId = email.inReplyTo || (email.references && email.references[0]);
        let existingTicket = await this.findExistingTicket(threadId, fromEmail);

        // Also check subject for ticket number pattern (TKT-XXXXX)
        if (!existingTicket && email.subject) {
            const ticketMatch = email.subject.match(/TKT-[A-Z0-9]+-[A-Z0-9]+/);
            if (ticketMatch) {
                const [rows] = await pool.query(
                    'SELECT id, ticket_number FROM tickets WHERE ticket_number = ?',
                    [ticketMatch[0]]
                );
                if (rows.length > 0) existingTicket = rows[0];
            }
        }

        if (existingTicket) {
            // Add reply to existing ticket
            await this.addTicketMessage(existingTicket.id, email, 'customer');
            console.log(`Added reply to ticket ${existingTicket.ticket_number}`);
            return { action: 'reply', ticketNumber: existingTicket.ticket_number };
        } else {
            // Create new ticket
            const ticket = await this.createTicket(email, department);
            return { action: 'create', ticketNumber: ticket.ticketNumber };
        }
    }

    async fetchAndProcessEmails(departmentEmail = null) {
        const emailAccount = departmentEmail || this.config.user;
        const results = { processed: 0, errors: 0, skipped: 0 };

        try {
            await this.connect();
            await this.openMailbox('INBOX', false);

            // Get department info
            const department = await this.getDepartmentByEmail(emailAccount);
            if (!department) {
                throw new Error(`Department not found for email: ${emailAccount}`);
            }

            // Search for unread emails
            const emailUids = await this.searchEmails(['UNSEEN']);
            console.log(`Found ${emailUids.length} unread emails`);

            for (const uid of emailUids) {
                try {
                    // Check if already processed
                    if (await this.isEmailProcessed(emailAccount, uid)) {
                        results.skipped++;
                        continue;
                    }

                    // Fetch and parse email
                    const email = await this.fetchEmail(uid);

                    // Skip emails from our own domain (auto-replies, etc.)
                    const fromEmail = email.from?.value?.[0]?.address || '';
                    if (fromEmail.endsWith('@code0.space')) {
                        await this.logEmailProcessed(emailAccount, uid, email.messageId, 'skipped', 'Internal email');
                        await this.markAsSeen(uid);
                        results.skipped++;
                        continue;
                    }

                    // Process the email
                    await this.processEmail(email, department);

                    // Mark as processed
                    await this.logEmailProcessed(emailAccount, uid, email.messageId, 'processed');
                    await this.markAsSeen(uid);
                    results.processed++;

                } catch (err) {
                    console.error(`Error processing email UID ${uid}:`, err);
                    await this.logEmailProcessed(emailAccount, uid, null, 'failed', err.message);
                    results.errors++;
                }
            }

        } catch (err) {
            console.error('IMAP fetch error:', err);
            throw err;
        } finally {
            this.disconnect();
        }

        return results;
    }
}

// Singleton instance for default support email
const supportImapService = new ImapService();

module.exports = {
    ImapService,
    supportImapService,
    fetchSupportEmails: () => supportImapService.fetchAndProcessEmails()
};

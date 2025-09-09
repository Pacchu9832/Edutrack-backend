const pool = require('../db');
const admin = require('firebase-admin');

// Initialize Firebase Admin SDK (you'll need to add your service account key)
// const serviceAccount = require('../config/firebase-service-account.json');
// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount)
// });

class PushNotificationController {
  
  // Register FCM token for a user
  static async registerToken(req, res) {
    try {
      const { user_id, token, device_type, device_info } = req.body;

      if (!user_id || !token || !device_type) {
        return res.status(400).json({ 
          success: false, 
          message: 'user_id, token, and device_type are required' 
        });
      }

      // Deactivate old tokens for this user and device type
      await pool.query(
        'UPDATE fcm_tokens SET is_active = FALSE WHERE user_id = ? AND device_type = ?',
        [user_id, device_type]
      );

      // Insert new token
      await pool.query(
        `INSERT INTO fcm_tokens (user_id, token, device_type, device_info, is_active) 
         VALUES (?, ?, ?, ?, TRUE)
         ON DUPLICATE KEY UPDATE 
         is_active = TRUE, 
         device_info = VALUES(device_info), 
         updated_at = CURRENT_TIMESTAMP`,
        [user_id, token, device_type, JSON.stringify(device_info || {})]
      );

      res.json({ success: true, message: 'Token registered successfully' });
    } catch (error) {
      console.error('Error registering FCM token:', error);
      res.status(500).json({ success: false, message: 'Failed to register token' });
    }
  }

  // Send push notification to specific user
  static async sendToUser(userId, notificationData) {
    try {
      const { title, body, type, data = {}, related_id, related_type, priority = 'normal' } = notificationData;

      // Check user notification preferences
      const [preferences] = await pool.query(
        'SELECT * FROM notification_preferences WHERE user_id = ?',
        [userId]
      );

      if (preferences.length === 0 || !preferences[0].push_enabled) {
        console.log(`Push notifications disabled for user ${userId}`);
        return { success: false, message: 'Push notifications disabled' };
      }

      const userPrefs = preferences[0];

      // Check if notification type is enabled
      const typeEnabled = {
        'leave_approval': userPrefs.leave_approval,
        'leave_status': userPrefs.leave_status,
        'notice': userPrefs.notices,
        'academic': userPrefs.academic_updates,
        'emergency': userPrefs.emergency_alerts,
        'reminder': userPrefs.reminders
      };

      if (!typeEnabled[type]) {
        console.log(`Notification type ${type} disabled for user ${userId}`);
        return { success: false, message: 'Notification type disabled' };
      }

      // Check quiet hours
      if (userPrefs.quiet_hours_enabled && type !== 'emergency') {
        const now = new Date();
        const currentTime = now.toTimeString().slice(0, 8);
        const quietStart = userPrefs.quiet_start_time;
        const quietEnd = userPrefs.quiet_end_time;

        if (this.isInQuietHours(currentTime, quietStart, quietEnd)) {
          console.log(`Notification delayed due to quiet hours for user ${userId}`);
          // Schedule for later (you can implement scheduling logic)
          return { success: false, message: 'Delayed due to quiet hours' };
        }
      }

      // Get active FCM tokens for user
      const [tokens] = await pool.query(
        'SELECT token FROM fcm_tokens WHERE user_id = ? AND is_active = TRUE',
        [userId]
      );

      if (tokens.length === 0) {
        console.log(`No active FCM tokens for user ${userId}`);
        return { success: false, message: 'No active tokens' };
      }

      // Store notification in database
      const [notificationResult] = await pool.query(
        `INSERT INTO push_notifications 
         (user_id, title, body, type, data, related_id, related_type, priority, status) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [userId, title, body, type, JSON.stringify(data), related_id, related_type, priority]
      );

      const notificationId = notificationResult.insertId;

      // Prepare FCM message
      const message = {
        notification: {
          title: title,
          body: body
        },
        data: {
          notification_id: notificationId.toString(),
          type: type,
          related_id: related_id ? related_id.toString() : '',
          related_type: related_type || '',
          ...data
        },
        android: {
          priority: priority === 'urgent' ? 'high' : 'normal',
          notification: {
            sound: 'default',
            click_action: 'FLUTTER_NOTIFICATION_CLICK'
          }
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1
            }
          }
        }
      };

      // Send to all user's tokens
      const tokenList = tokens.map(t => t.token);
      let successCount = 0;
      let failureCount = 0;

      try {
        // Uncomment when Firebase is configured
        // const response = await admin.messaging().sendMulticast({
        //   tokens: tokenList,
        //   ...message
        // });
        
        // successCount = response.successCount;
        // failureCount = response.failureCount;

        // For now, simulate success
        successCount = tokenList.length;
        
        // Update notification status
        await pool.query(
          'UPDATE push_notifications SET status = ?, sent_at = CURRENT_TIMESTAMP WHERE id = ?',
          [successCount > 0 ? 'sent' : 'failed', notificationId]
        );

        console.log(`Notification sent to user ${userId}: ${successCount} success, ${failureCount} failures`);
        
        return { 
          success: true, 
          notification_id: notificationId,
          sent_count: successCount,
          failed_count: failureCount 
        };

      } catch (fcmError) {
        console.error('FCM Error:', fcmError);
        await pool.query(
          'UPDATE push_notifications SET status = ? WHERE id = ?',
          ['failed', notificationId]
        );
        return { success: false, message: 'FCM send failed' };
      }

    } catch (error) {
      console.error('Error sending push notification:', error);
      return { success: false, message: 'Internal error' };
    }
  }

  // Send notification using template
  static async sendFromTemplate(templateName, userId, variables = {}) {
    try {
      // Get template
      const [templates] = await pool.query(
        'SELECT * FROM notification_templates WHERE name = ? AND is_active = TRUE',
        [templateName]
      );

      if (templates.length === 0) {
        throw new Error(`Template ${templateName} not found`);
      }

      const template = templates[0];

      // Replace variables in template
      let title = template.title_template;
      let body = template.body_template;
      
      Object.keys(variables).forEach(key => {
        const placeholder = `{{${key}}}`;
        title = title.replace(new RegExp(placeholder, 'g'), variables[key]);
        body = body.replace(new RegExp(placeholder, 'g'), variables[key]);
      });

      const data = template.data_template ? JSON.parse(template.data_template) : {};

      return await this.sendToUser(userId, {
        title,
        body,
        type: template.type,
        data,
        related_id: variables.related_id,
        related_type: variables.related_type
      });

    } catch (error) {
      console.error('Error sending template notification:', error);
      return { success: false, message: error.message };
    }
  }

  // Mark notification as read
  static async markAsRead(req, res) {
    try {
      const { notification_id, user_id } = req.body;

      await pool.query(
        'UPDATE push_notifications SET read_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
        [notification_id, user_id]
      );

      res.json({ success: true });
    } catch (error) {
      console.error('Error marking notification as read:', error);
      res.status(500).json({ success: false, message: 'Failed to mark as read' });
    }
  }

  // Get user notifications
  static async getUserNotifications(req, res) {
    try {
      const { user_id } = req.params;
      const { limit = 50, offset = 0, unread_only = false } = req.query;

      let query = `
        SELECT id, title, body, type, data, related_id, related_type, 
               priority, read_at, created_at
        FROM push_notifications 
        WHERE user_id = ?
      `;
      
      const params = [user_id];

      if (unread_only === 'true') {
        query += ' AND read_at IS NULL';
      }

      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      params.push(parseInt(limit), parseInt(offset));

      const [notifications] = await pool.query(query, params);

      // Parse JSON data field
      const formattedNotifications = notifications.map(notif => ({
        ...notif,
        data: notif.data ? JSON.parse(notif.data) : {},
        is_read: notif.read_at !== null
      }));

      res.json({ success: true, notifications: formattedNotifications });
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
    }
  }

  // Update notification preferences
  static async updatePreferences(req, res) {
    try {
      const { user_id } = req.params;
      const preferences = req.body;

      const allowedFields = [
        'leave_approval', 'leave_status', 'notices', 'academic_updates', 
        'emergency_alerts', 'reminders', 'push_enabled', 'email_enabled', 
        'sms_enabled', 'quiet_hours_enabled', 'quiet_start_time', 'quiet_end_time'
      ];

      const updates = [];
      const values = [];

      Object.keys(preferences).forEach(key => {
        if (allowedFields.includes(key)) {
          updates.push(`${key} = ?`);
          values.push(preferences[key]);
        }
      });

      if (updates.length === 0) {
        return res.status(400).json({ success: false, message: 'No valid fields to update' });
      }

      values.push(user_id);

      await pool.query(
        `UPDATE notification_preferences SET ${updates.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
        values
      );

      res.json({ success: true, message: 'Preferences updated successfully' });
    } catch (error) {
      console.error('Error updating preferences:', error);
      res.status(500).json({ success: false, message: 'Failed to update preferences' });
    }
  }

  // Helper method to check quiet hours
  static isInQuietHours(currentTime, quietStart, quietEnd) {
    if (quietStart <= quietEnd) {
      return currentTime >= quietStart && currentTime <= quietEnd;
    } else {
      // Quiet hours span midnight
      return currentTime >= quietStart || currentTime <= quietEnd;
    }
  }

  // Send leave approval notification to parent
  static async notifyParentLeaveRequest(leaveRequestId, studentId, parentId) {
    try {
      // Get student and leave details
      const [leaveDetails] = await pool.query(`
        SELECT lr.*, u.name as student_name, s.class
        FROM leave_requests lr
        JOIN users u ON lr.student_id = u.id
        JOIN students s ON u.id = s.user_id
        WHERE lr.id = ?
      `, [leaveRequestId]);

      if (leaveDetails.length === 0) return;

      const leave = leaveDetails[0];

      return await this.sendFromTemplate('leave_request_parent', parentId, {
        student_name: leave.student_name,
        from_date: leave.from_date,
        to_date: leave.to_date,
        reason: leave.reason,
        related_id: leaveRequestId,
        related_type: 'leave_request'
      });
    } catch (error) {
      console.error('Error sending parent leave notification:', error);
    }
  }

  // Send leave approval notification to teacher
  static async notifyTeacherLeaveRequest(leaveRequestId, teacherId) {
    try {
      const [leaveDetails] = await pool.query(`
        SELECT lr.*, u.name as student_name, s.class
        FROM leave_requests lr
        JOIN users u ON lr.student_id = u.id
        JOIN students s ON u.id = s.user_id
        WHERE lr.id = ?
      `, [leaveRequestId]);

      if (leaveDetails.length === 0) return;

      const leave = leaveDetails[0];

      return await this.sendFromTemplate('leave_request_teacher', teacherId, {
        student_name: leave.student_name,
        class: leave.class,
        from_date: leave.from_date,
        to_date: leave.to_date,
        related_id: leaveRequestId,
        related_type: 'leave_request'
      });
    } catch (error) {
      console.error('Error sending teacher leave notification:', error);
    }
  }

  // Send leave status notification to student
  static async notifyLeaveStatus(leaveRequestId, studentId, status) {
    try {
      const [leaveDetails] = await pool.query(`
        SELECT from_date, to_date FROM leave_requests WHERE id = ?
      `, [leaveRequestId]);

      if (leaveDetails.length === 0) return;

      const leave = leaveDetails[0];
      const templateName = status === 'approved' ? 'leave_approved' : 'leave_rejected';

      return await this.sendFromTemplate(templateName, studentId, {
        from_date: leave.from_date,
        to_date: leave.to_date,
        related_id: leaveRequestId,
        related_type: 'leave_request'
      });
    } catch (error) {
      console.error('Error sending leave status notification:', error);
    }
  }

  // Send new notice notification
  static async notifyNewNotice(noticeId, recipientIds) {
    try {
      const [noticeDetails] = await pool.query(`
        SELECT reason, message FROM notices WHERE id = ?
      `, [noticeId]);

      if (noticeDetails.length === 0) return;

      const notice = noticeDetails[0];

      const promises = recipientIds.map(userId => 
        this.sendFromTemplate('new_notice', userId, {
          reason: notice.reason,
          message: notice.message,
          related_id: noticeId,
          related_type: 'notice'
        })
      );

      return await Promise.all(promises);
    } catch (error) {
      console.error('Error sending notice notifications:', error);
    }
  }
}

module.exports = PushNotificationController;

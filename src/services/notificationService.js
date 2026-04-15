// Notification Service - connects to backend notification API
// This replaces the mock SMS service with real backend integration

const API_BASE_URL = 'http://localhost:8000';

class NotificationService {
  constructor() {
    this.apiSecret = 'csm_secure_ai_access_2024';
  }

  async sendNotification(notificationData) {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSM-Secret': this.apiSecret
        },
        body: JSON.stringify(notificationData)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Notification service error:', error);
      return { success: false, error: error.message };
    }
  }

  async sendBroadcastNotification(broadcastData) {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/broadcast`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSM-Secret': this.apiSecret
        },
        body: JSON.stringify(broadcastData)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Broadcast notification error:', error);
      return { success: false, error: error.message };
    }
  }

  async getNotificationLogs(limit = 50) {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/logs?limit=${limit}`, {
        method: 'GET',
        headers: {
          'X-CSM-Secret': this.apiSecret
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching notification logs:', error);
      return { logs: [], total: 0 };
    }
  }

  async getDeliveryStats() {
    try {
      const response = await fetch(`${API_BASE_URL}/notifications/delivery-stats`, {
        method: 'GET',
        headers: {
          'X-CSM-Secret': this.apiSecret
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error fetching delivery stats:', error);
      return { 
        total_notifications: 0, 
        sent: 0, 
        failed: 0, 
        success_rate: 0 
      };
    }
  }

  // Helper method to send incident status updates
  async sendIncidentStatusUpdate(incident, user, newStatus) {
    const urgencyMap = {
      'low': 'Information',
      'medium': 'Attention Required', 
      'high': 'Urgent',
      'critical': 'Critical'
    };

    const message = `PrimeWater Incident Update\n\nIncident #${incident.id}\nStatus: ${newStatus}\nUrgency: ${urgencyMap[incident.urgency] || 'Unknown'}\n\n${incident.description || ''}\n\nThank you for using PrimeWater services.`;

    const notificationData = {
      user_id: user.id,
      user_email: user.email,
      user_phone: user.phone,
      message: message,
      notification_type: 'both', // Send both SMS and email
      incident_id: incident.id,
      urgency: incident.urgency
    };

    return await this.sendNotification(notificationData);
  }

  // Helper method to send critical incident alerts to supervisors
  async sendCriticalIncidentAlert(incident, supervisors) {
    const message = `CRITICAL INCIDENT ALERT\n\nIncident #${incident.id}\nType: ${incident.type}\nLocation: ${incident.location}\nReported: ${new Date(incident.createdAt).toLocaleString()}\n\n${incident.description || ''}\n\nImmediate response required.`;

    const promises = supervisors.map(supervisor => {
      return this.sendNotification({
        user_id: supervisor.id,
        user_email: supervisor.email,
        user_phone: supervisor.phone,
        message: message,
        notification_type: 'both',
        incident_id: incident.id,
        urgency: 'critical'
      });
    });

    return await Promise.all(promises);
  }
}

export default new NotificationService();

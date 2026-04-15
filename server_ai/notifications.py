from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import os
import json
from datetime import datetime
import uuid
import asyncio
import aiohttp
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import smtplib
from dotenv import load_dotenv

load_dotenv()

router = APIRouter(prefix="/notifications", tags=["notifications"])

class NotificationRequest(BaseModel):
    user_id: str
    user_email: Optional[str] = None
    user_phone: Optional[str] = None
    message: str
    notification_type: str  # 'sms', 'email', 'both'
    incident_id: Optional[str] = None
    urgency: Optional[str] = None

class BroadcastNotification(BaseModel):
    title: str
    content: str
    notification_type: str  # 'urgent', 'advisory', 'maintenance'
    target_roles: List[str] = ['customer']

class NotificationLog(BaseModel):
    id: str
    user_id: str
    type: str
    message: str
    status: str  # 'pending', 'sent', 'failed'
    created_at: datetime
    error_message: Optional[str] = None

# In-memory storage for demo (in production, use database)
notification_logs: List[NotificationLog] = []

# Email configuration
SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")

# SMS configuration (using a mock service for demo)
SMS_API_KEY = os.getenv("SMS_API_KEY", "demo_key")
SMS_API_URL = os.getenv("SMS_API_URL", "https://api.mocksms.com/send")

async def send_email(to_email: str, subject: str, body: str) -> bool:
    """Send email notification"""
    try:
        if not SMTP_USER or not SMTP_PASSWORD:
            # Mock email sending for demo
            print(f"[EMAIL MOCK] To: {to_email}")
            print(f"[EMAIL MOCK] Subject: {subject}")
            print(f"[EMAIL MOCK] Body: {body}")
            return True

        msg = MIMEMultipart()
        msg['From'] = SMTP_USER
        msg['To'] = to_email
        msg['Subject'] = subject

        msg.attach(MIMEText(body, 'plain'))

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()
        server.login(SMTP_USER, SMTP_PASSWORD)
        text = msg.as_string()
        server.sendmail(SMTP_USER, to_email, text)
        server.quit()
        
        return True
    except Exception as e:
        print(f"Email sending failed: {e}")
        return False

async def send_sms(to_phone: str, message: str) -> bool:
    """Send SMS notification"""
    try:
        if SMS_API_KEY == "demo_key":
            # Mock SMS sending for demo
            print(f"[SMS MOCK] To: {to_phone}")
            print(f"[SMS MOCK] Message: {message}")
            return True

        payload = {
            "api_key": SMS_API_KEY,
            "to": to_phone,
            "message": message
        }

        async with aiohttp.ClientSession() as session:
            async with session.post(SMS_API_URL, json=payload) as response:
                if response.status == 200:
                    return True
                else:
                    print(f"SMS API error: {response.status}")
                    return False
    except Exception as e:
        print(f"SMS sending failed: {e}")
        return False

@router.post("/send")
async def send_notification(request: NotificationRequest):
    """Send notification to a specific user"""
    log_id = str(uuid.uuid4())
    created_at = datetime.now()
    
    results = []
    
    # Send SMS if requested and phone number provided
    if request.notification_type in ['sms', 'both'] and request.user_phone:
        sms_log = NotificationLog(
            id=f"{log_id}_sms",
            user_id=request.user_id,
            type="sms",
            message=request.message,
            status="pending",
            created_at=created_at
        )
        
        sms_success = await send_sms(request.user_phone, request.message)
        sms_log.status = "sent" if sms_success else "failed"
        
        if not sms_success:
            sms_log.error_message = "SMS service unavailable"
        
        notification_logs.append(sms_log)
        results.append({"type": "sms", "status": sms_log.status})
    
    # Send Email if requested and email provided
    if request.notification_type in ['email', 'both'] and request.user_email:
        subject = f"PrimeWater Alert - {request.urgency.upper() if request.urgency else 'Notification'}"
        if request.incident_id:
            subject += f" (Incident #{request.incident_id})"
        
        email_log = NotificationLog(
            id=f"{log_id}_email",
            user_id=request.user_id,
            type="email",
            message=request.message,
            status="pending",
            created_at=created_at
        )
        
        email_success = await send_email(request.user_email, subject, request.message)
        email_log.status = "sent" if email_success else "failed"
        
        if not email_success:
            email_log.error_message = "Email service unavailable"
        
        notification_logs.append(email_log)
        results.append({"type": "email", "status": email_log.status})
    
    return {
        "success": any(r["status"] == "sent" for r in results),
        "notification_id": log_id,
        "results": results
    }

@router.post("/broadcast")
async def send_broadcast_notification(broadcast: BroadcastNotification):
    """Send broadcast notification to multiple users"""
    # This would typically fetch users from database
    # For demo, we'll simulate the broadcast
    message = f"PRIMEWATER ALERT\n[{broadcast.notification_type.upper()}]\n\n{broadcast.title}\n\n{broadcast.content}"
    
    # Mock user data - in production, fetch from database
    mock_users = [
        {"id": "user1", "email": "customer1@example.com", "phone": "+1234567890", "role": "customer"},
        {"id": "user2", "email": "customer2@example.com", "phone": "+1234567891", "role": "customer"},
        {"id": "admin1", "email": "admin@example.com", "phone": "+1234567892", "role": "admin"}
    ]
    
    target_users = [u for u in mock_users if u["role"] in broadcast.target_roles]
    
    results = []
    total_sent = 0
    total_failed = 0
    
    for user in target_users:
        notification = NotificationRequest(
            user_id=user["id"],
            user_email=user["email"],
            user_phone=user["phone"],
            message=message,
            notification_type="both",
            urgency=broadcast.notification_type
        )
        
        result = await send_notification(notification)
        if result["success"]:
            total_sent += 1
        else:
            total_failed += 1
        results.append({"user_id": user["id"], "result": result})
    
    return {
        "success": total_sent > 0,
        "total_targeted": len(target_users),
        "total_sent": total_sent,
        "total_failed": total_failed,
        "delivery_report": {
            "delivered": total_sent,
            "failed": total_failed,
            "failure_reasons": ["Service unavailable"] if total_failed > 0 else []
        }
    }

@router.get("/logs")
async def get_notification_logs(limit: int = 50):
    """Get notification logs for admin dashboard"""
    return {
        "logs": notification_logs[-limit:],
        "total": len(notification_logs)
    }

@router.get("/delivery-stats")
async def get_delivery_stats():
    """Get delivery statistics for broadcast reports"""
    sent_count = len([log for log in notification_logs if log.status == "sent"])
    failed_count = len([log for log in notification_logs if log.status == "failed"])
    
    return {
        "total_notifications": len(notification_logs),
        "sent": sent_count,
        "failed": failed_count,
        "success_rate": (sent_count / len(notification_logs) * 100) if notification_logs else 0
    }

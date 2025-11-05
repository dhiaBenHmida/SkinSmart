import React from 'react';

interface EmailTemplateProps {
  recipientName?: string;
  timestamp: string;
}

const EmailTemplate: React.FC<EmailTemplateProps> = ({ 
  recipientName = 'there', 
  timestamp 
}) => {
  return (
    <div style={{ 
      fontFamily: 'Arial, sans-serif',
      maxWidth: '600px',
      margin: '0 auto',
      padding: '20px',
      color: '#333'
    }}>
      <div style={{
        backgroundColor: '#f8f9fa',
        padding: '20px',
        borderRadius: '5px',
        marginBottom: '20px'
      }}>
        <h1 style={{ 
          color: '#0097B2', 
          marginTop: 0,
          marginBottom: '10px'
        }}>
          Hello {recipientName}!
        </h1>
        <p style={{ fontSize: '16px', lineHeight: '1.5' }}>
          This is a test email from Tachafy Skin Survey.
        </p>
      </div>
      
      <div style={{ padding: '10px 0' }}>
        <p style={{ fontSize: '16px', lineHeight: '1.5' }}>
          This email was sent at <strong>{timestamp}</strong> to verify that our email system is working correctly.
        </p>
        <p style={{ fontSize: '16px', lineHeight: '1.5' }}>
          If you received this email, it means the email sending functionality is working as expected.
        </p>
      </div>
      
      <div style={{
        borderTop: '1px solid #eee',
        marginTop: '30px',
        paddingTop: '20px',
        fontSize: '14px',
        color: '#666'
      }}>
        <p>
          &copy; {new Date().getFullYear()} Tachafy Skin Survey. All rights reserved.
        </p>
        <p>
          This is an automated message, please do not reply to this email.
        </p>
      </div>
    </div>
  );
};

export default EmailTemplate; 
import mongoose from 'mongoose';

const oauthTicketSchema = new mongoose.Schema(
  {
    ticket: { type: String, required: true, unique: true },
    customer_id: { type: String, required: true },
    intent: { type: String, default: 'login' },
    expires_at: { type: Date, required: true },
    used: { type: Boolean, default: false },
    created_at: { type: String },
  },
  { versionKey: false, collection: 'oauth_tickets' },
);

oauthTicketSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

const OauthTicket = mongoose.models.OauthTicket || mongoose.model('OauthTicket', oauthTicketSchema);

export default OauthTicket;

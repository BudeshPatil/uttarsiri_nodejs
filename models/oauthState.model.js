import mongoose from 'mongoose';

const oauthStateSchema = new mongoose.Schema(
  {
    state: { type: String, required: true, unique: true },
    provider: { type: String, required: true },
    code_verifier: { type: String, required: true },
    nonce: { type: String, required: true },
    intent: { type: String, enum: ['login', 'link'], default: 'login' },
    customer_id: { type: String, default: null },
    locale: { type: String, default: 'en' },
    next_path: { type: String, default: null },
    expires_at: { type: Date, required: true },
    created_at: { type: String },
  },
  { versionKey: false, collection: 'oauth_states' },
);

oauthStateSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

const OauthState = mongoose.models.OauthState || mongoose.model('OauthState', oauthStateSchema);

export default OauthState;

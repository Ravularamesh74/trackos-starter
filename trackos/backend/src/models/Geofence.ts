import mongoose, { Document, Schema } from 'mongoose';

export interface IGeofence extends Document {
  name: string;
  description?: string;
  ownerId: string;
  center: { type: 'Point'; coordinates: [number, number] };
  radiusMeters: number;
  alertOnEnter: boolean;
  alertOnExit: boolean;
  notifyUserIds: string[];
  isActive: boolean;
  color?: string;
  createdAt: Date;
}

const GeofenceSchema = new Schema<IGeofence>({
  name: { type: String, required: true, trim: true },
  description: { type: String },
  ownerId: { type: String, required: true },
  center: {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  radiusMeters: { type: Number, required: true, min: 50 },
  alertOnEnter: { type: Boolean, default: true },
  alertOnExit: { type: Boolean, default: true },
  notifyUserIds: [{ type: String }],
  isActive: { type: Boolean, default: true },
  color: { type: String, default: '#00e5a0' },
}, { timestamps: true });

GeofenceSchema.index({ center: '2dsphere' });
GeofenceSchema.index({ ownerId: 1 });

export const Geofence = mongoose.model<IGeofence>('Geofence', GeofenceSchema);

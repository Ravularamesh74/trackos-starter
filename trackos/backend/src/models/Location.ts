import mongoose, { Document, Schema } from 'mongoose';

export interface ILocation extends Document {
  userId: string;
  coordinates: { type: 'Point'; coordinates: [number, number] }; // [lng, lat]
  lat: number;
  lng: number;
  accuracy?: number;
  speed?: number;
  heading?: number;
  altitude?: number;
  timestamp: Date;
}

const LocationSchema = new Schema<ILocation>({
  userId: { type: String, required: true, index: true },
  // GeoJSON Point — required for $near / $geoWithin queries
  coordinates: {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
    },
  },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  accuracy: { type: Number },
  speed: { type: Number },
  heading: { type: Number },
  altitude: { type: Number },
  timestamp: { type: Date, required: true, default: Date.now },
}, {
  // No automatic timestamps — we use the GPS timestamp field
  versionKey: false,
});

// 2dsphere index for geospatial queries
LocationSchema.index({ coordinates: '2dsphere' });

// Compound index for user history queries (most common pattern)
LocationSchema.index({ userId: 1, timestamp: -1 });

// TTL index: auto-delete raw points older than 90 days
// Aggregated/archived data lives in a separate collection
LocationSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const Location = mongoose.model<ILocation>('Location', LocationSchema);

import mongoose from 'mongoose';

/** An uploaded picture, used when STORAGE_DRIVER is "database". The id is the file name. */
export default mongoose.model('StoredImage', new mongoose.Schema({
  _id: String,
  data: { type: Buffer, required: true },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }));

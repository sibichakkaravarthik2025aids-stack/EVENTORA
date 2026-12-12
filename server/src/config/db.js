
import mongoose from 'mongoose';

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  try {
    if (!uri) {
      throw new Error('MONGODB_URI is missing in your .env file');
    }

    mongoose.set('strictQuery', true);

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log('MongoDB connected successfully!');
    console.log(`Database Host: ${mongoose.connection.host}`);
    console.log(`Database Name: ${mongoose.connection.name}`);

  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    throw error;
  }
}

export async function disconnectDatabase() {
  try {
    await mongoose.disconnect();
    console.log('MongoDB disconnected successfully!');
  } catch (error) {
    console.error('MongoDB disconnection failed:', error.message);
    throw error;
  }
}

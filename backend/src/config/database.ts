import mongoose from "mongoose";

const connectDB = async (): Promise<void> => {
    try{
   const connection = await mongoose.connect(
     process.env.MONGODB_URI as string,
   )

   console.log(`mongoDb connected successfully to ${connection.connection.host}`);
    }catch(error){
  console.error('Error connecting to MongoDB:', error);
  process.exit(1); // Exit the process with an error code
    }
}

export default connectDB;
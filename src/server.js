import dotenv from 'dotenv';
import mongoose from 'mongoose';
import axios from 'axios';
import app from './app.js';

dotenv.config();

console.log("Current Directory:", process.cwd());
console.log("Mongo URI:", process.env.MONGODB_URI);
console.log("BASE_URL:", process.env.BASE_URL);

const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const BASE_URL = process.env.BASE_URL;

let dataSet = [];

const loadData = async () => {
  try {

    console.log("BASE_URL:", BASE_URL);

    const response = await axios.post(`${BASE_URL}/public/token`, {
      studentId: "E0223008",
      set:"setB",
      password: "380507"
    });

    console.log("Token API Success");

    const { token, dataUrl } = response.data;

    console.log("Token:", token);
    console.log("Data URL:", dataUrl);

    const response2 = await axios.get(`${BASE_URL}${dataUrl}`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    dataSet = response2.data;

    console.log("Dataset loaded successfully");
    console.log("Total Records:", dataSet.length);

    if (dataSet.length > 0) {
      console.log("First Record:");
      console.log(JSON.stringify(dataSet[0], null, 2));
    }

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });

  } catch (err) {

    console.log("Status:", err.response?.status);
    console.log("Data:", err.response?.data);
    console.log("Message:", err.message);

  }
};

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB Atlas successfully.');
    loadData();
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB Atlas:', err);
    process.exit(1);
  });

export { dataSet };
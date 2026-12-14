import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js"
import Razorpay from "razorpay";
import crypto from "crypto";

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

//config variables
const currency = "INR";

const frontend_URL = 'http://localhost:5173';

// Placing User Order for Frontend using Razorpay
const placeOrder = async (req, res) => {
    try {
        const newOrder = new orderModel({
            userId: req.body.userId,
            items: req.body.items,
            amount: req.body.amount,
            address: req.body.address,
        });
        await newOrder.save();

        const rzpOrder = await razorpay.orders.create({
            amount: Math.round(newOrder.amount * 100),   // paise, must be an integer
            currency,
            receipt: String(newOrder._id),
        });
        newOrder.razorpayOrderId = rzpOrder.id;
        await newOrder.save();

        res.json({
            success: true,
            order_id: rzpOrder.id,
            amount: rzpOrder.amount,
            currency: rzpOrder.currency,
            key: process.env.RAZORPAY_KEY_ID,
            orderId: newOrder._id,
        });
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" });
    }
};

// Placing User Order for Frontend using Razorpay
const placeOrderCod = async (req, res) => {

    try {
        const newOrder = new orderModel({
            userId: req.body.userId,
            items: req.body.items,
            amount: req.body.amount,
            address: req.body.address,
            payment: true,
        })
        await newOrder.save();
        await userModel.findByIdAndUpdate(req.body.userId, { cartData: {} });

        res.json({ success: true, message: "Order Placed" });

    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

// Listing Order for Admin panel
const listOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({});
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

// User Orders for Frontend
const userOrders = async (req, res) => {
    try {
        const orders = await orderModel.find({ userId: req.body.userId });
        res.json({ success: true, data: orders })
    } catch (error) {
        console.log(error);
        res.json({ success: false, message: "Error" })
    }
}

const updateStatus = async (req, res) => {
    console.log(req.body);
    try {
        await orderModel.findByIdAndUpdate(req.body.orderId, { status: req.body.status });
        res.json({ success: true, message: "Status Updated" })
    } catch (error) {
        res.json({ success: false, message: "Error" })
    }

}

const verifyOrder = async (req, res) => {
    const { orderId, razorpay_payment_id, razorpay_signature } = req.body;
    try {
        const order = await orderModel.findById(orderId);
        if (!order || !order.razorpayOrderId) {
            return res.json({ success: false, message: "Order not found" });
        }
        const expected = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(order.razorpayOrderId + "|" + razorpay_payment_id)
            .digest("hex");

        if (expected === razorpay_signature) {
            order.payment = true;
            await order.save();
            await userModel.findByIdAndUpdate(order.userId, { cartData: {} });
            res.json({ success: true, message: "Paid" });
        } else {
            res.json({ success: false, message: "Payment verification failed" });
        }
    } catch (error) {
        res.json({ success: false, message: "Not Verified" });
    }
};

const cancelOrder = async (req, res) => {
    try {
        await orderModel.findOneAndDelete({ _id: req.body.orderId, payment: false });
        res.json({ success: true });
    } catch (error) {
        res.json({ success: false });
    }
};

export { placeOrder, listOrders, userOrders, updateStatus, verifyOrder, placeOrderCod, cancelOrder };
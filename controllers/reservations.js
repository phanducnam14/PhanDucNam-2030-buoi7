let mongoose = require('mongoose');
let reservationModel = require('../schemas/reservations');
let inventoryModel = require('../schemas/inventories');
let cartModel = require('../schemas/cart');
let productModel = require('../schemas/products');

module.exports = {
    getAllUserReservations: async function(userId) {
        return await reservationModel.find({ user: userId }).populate('items.product', 'title price').sort({ createdAt: -1 });
    },
    getReservationById: async function(userId, id) {
        let reservation = await reservationModel.findOne({ _id: id, user: userId }).populate('items.product', 'title price');
        if (!reservation) throw new Error('Reservation not found or access denied');
        return reservation;
    },
    reserveACart: async function(userId, session) {
        let cart = await cartModel.findOne({ user: userId }).populate('items.product');
        if (!cart || cart.items.length === 0) throw new Error('Cart is empty');

        let existingActive = await reservationModel.findOne({ user: userId, status: 'actived' });
        if (existingActive) throw new Error('Active reservation exists');

        let items = [];
        let totalAmount = 0;
        for (let item of cart.items) {
            if (!item.product) throw new Error('Invalid product in cart');
            let inv = await inventoryModel.findOne({ product: item.product._id });
            if (!inv || inv.stock < item.quantity) throw new Error(`Insufficient stock for ${item.product.title}`);
            let subtotal = item.product.price * item.quantity;
            items.push({
                product: item.product._id,
                quantity: item.quantity,
                price: item.product.price,
                subtotal: subtotal
            });
            totalAmount += subtotal;
            await inventoryModel.findByIdAndUpdate(inv._id, { $inc: { reserved: item.quantity } }, { session });
        }

        let newReservation = new reservationModel({
            user: userId,
            items: items,
            totalAmount: totalAmount,
            status: 'actived',
            ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h
        });
        await newReservation.save({ session });

        // Clear cart
        cart.items = [];
        await cart.save({ session });

        return await newReservation.populate('items.product', 'title price');
    },
    reserveItems: async function(userId, bodyItems, session) {
        let existingActive = await reservationModel.findOne({ user: userId, status: 'actived' });
        if (existingActive) throw new Error('Active reservation exists');

        if (!bodyItems || !Array.isArray(bodyItems) || bodyItems.length === 0) throw new Error('Invalid items');

        let items = [];
        let totalAmount = 0;
        for (let bItem of bodyItems) {
            let product = await productModel.findById(bItem.product);
            if (!product) throw new Error('Product not found');
            let inv = await inventoryModel.findOne({ product: bItem.product });
            if (!inv || inv.stock < bItem.quantity) throw new Error(`Insufficient stock for ${product.title}`);
            let subtotal = product.price * bItem.quantity;
            items.push({
                product: bItem.product,
                quantity: bItem.quantity,
                price: product.price,
                subtotal: subtotal
            });
            totalAmount += subtotal;
            await inventoryModel.findByIdAndUpdate(inv._id, { $inc: { reserved: bItem.quantity } }, { session });
        }

        let newReservation = new reservationModel({
            user: userId,
            items: items,
            totalAmount: totalAmount,
            status: 'actived',
            ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h
        });
        await newReservation.save({ session });

        return await newReservation.populate('items.product', 'title price');
    },
    cancelReserve: async function(userId, id, session) {
        let reservation = await reservationModel.findOne({ _id: id, user: userId, status: 'actived' });
        if (!reservation) throw new Error('Active reservation not found');

        for (let item of reservation.items) {
            await inventoryModel.findOneAndUpdate(
                { product: item.product },
                { $inc: { reserved: -item.quantity } }
            );
        }

        reservation.status = 'cancelled';
        await reservation.save({ session });
        return reservation;
    }
};

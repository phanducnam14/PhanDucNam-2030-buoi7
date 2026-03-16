var express = require("express");
var router = express.Router();
let reservationController = require('../controllers/reservations');
let { checkLogin } = require('../utils/authHandler.js');
let mongoose = require("mongoose");

// GET /api/v1/reservations/ - user's all reservations
router.get("/", checkLogin, async function (req, res, next) {
  try {
    let result = await reservationController.getAllUserReservations(req.userId);
    res.send(result);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

// GET /api/v1/reservations/:id - user's specific reservation
router.get("/:id", checkLogin, async function (req, res, next) {
  try {
    let result = await reservationController.getReservationById(req.userId, req.params.id);
    res.send(result);
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

// POST /api/v1/reservations/reserveACart
router.post("/reserveACart", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  session.startTransaction();
  try {
    let result = await reservationController.reserveACart(req.userId, session);
    await session.commitTransaction();
    session.endSession();
    res.send(result);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).send({ message: err.message });
  }
});

// POST /api/v1/reservations/reserveItems {items: [{product: id, quantity: num}]}
router.post("/reserveItems", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  session.startTransaction();
  try {
    let result = await reservationController.reserveItems(req.userId, req.body.items || [], session);
    await session.commitTransaction();
    session.endSession();
    res.send(result);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).send({ message: err.message });
  }
});

// POST /api/v1/reservations/cancelReserve/:id
router.post("/cancelReserve/:id", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  session.startTransaction();
  try {
    let result = await reservationController.cancelReserve(req.userId, req.params.id, session);
    await session.commitTransaction();
    session.endSession();
    res.send(result);
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    res.status(400).send({ message: err.message });
  }
});

module.exports = router;

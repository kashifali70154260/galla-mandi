import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const owner = { type: Schema.Types.ObjectId, required: true, index: true };
const text = { type: String, trim: true, maxlength: 200 };
const req = { ...text, required: true };
export const User = model('User', new Schema({ username: { ...req, unique: true, lowercase: true }, email: { ...text, lowercase: true }, hash: req, name: req, shop: req, mobile: text, role: { type: String, enum: ['owner', 'admin'], default: 'owner' }, approved: Boolean, fails: { type: Number, default: 0 }, lockUntil: Date, cnicLast4: text, address: text, doc: { type: String, select: false }, kgPerMaund: { type: Number, default: 40, min: 1 } }, { timestamps: true }));
export const Party = model('Party', new Schema({ owner, name: req, category: { ...req, enum: ['Farmer', 'Mill', 'Customer'] }, mobile: text, address: text, balance: { type: Number, default: 0 } }));
export const Item = model('Item', new Schema({ owner, name: req, unit: req, qty: { type: Number, min: 0, default: 0 }, cost: { type: Number, min: 0, default: 0 } }));
export const Entry = model('Entry', new Schema({ owner, type: req, date: { type: Date, required: true }, title: text, amount: Number, profit: Number, scope: text, notes: text, party: Schema.Types.ObjectId, item: Schema.Types.ObjectId, dBal: Number, dQty: Number, input: Object }, { timestamps: true }));

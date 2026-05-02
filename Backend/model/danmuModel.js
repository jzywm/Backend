const mongoose = require('mongoose');
const { baseModel } = require('./baseModel')
const danmuSchema = new mongoose.Schema({
    id: { type: String, required: true },
    videoID: { type: String, required: true },
    likeCount: { type: Number, default: 0 },
    userid: { type: String, required: true },
    content: { type: String, required: true },
    seq: { type: String, required: true },
    time: { type: Date, required: true },
    ...baseModel
})
module.exports = danmuSchema;

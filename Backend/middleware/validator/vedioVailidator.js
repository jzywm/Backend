const { body, query, validationResult } = require('express-validator');
const errorBack = require('./errorBack');

exports.validatePostVideo = errorBack([
    body('title')
        .notEmpty().withMessage('Username is required').bail()
        .isLength({ min: 3, max: 20 }).withMessage('Vedio title must be between 3 and 20 characters'),
    body('tags')
        .notEmpty().withMessage('tags is required').bail(),
    body('description')
        .notEmpty().withMessage('description is required').bail()
        .isLength({ min: 3, max: 60 }).withMessage('Vedio title must be between 3 and 60 characters'),
    body('videourl')
        .notEmpty().withMessage('videourl is required').bail(),
    body('coverurl')
        .notEmpty().withMessage('coverurl is required').bail()
])

exports.validateGetVideoList = errorBack([
    query('page').optional().isInt().withMessage('Page must be an integer'),
    query('limit').optional().isInt().withMessage('Limit must be an integer')
])

exports.validateGetDetailVideo = errorBack([
    query('videoID')
        .notEmpty().withMessage('Video ID is required')
        .isString().withMessage('Video ID must be a string')
])

exports.likevideo = errorBack([
    body('videoId')
        .notEmpty().withMessage('Video ID is required,11111111111111')
        .isString().withMessage('Video ID must be a string')
])

exports.collectvideo = errorBack([
    body('videoId')
        .notEmpty().withMessage('Video ID is required')
        .isString().withMessage('Video ID must be a string')
])
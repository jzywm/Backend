const { json } = require('express');
const crypto = require('crypto');
var lodash = require('lodash');
const { User, Video, Videostats, WatchHistory, Like, Collection } = require('../model/index');

// 提交视频
exports.postVedio = async (req, res) => { // 1. 加上 async
    try {
        const { _id, username, avatarImage } = req.user;
        const { title, tags, description, videourl, coverurl, longer } = req.body; // 2. 补全变量，改句号为分号
        // 3. 创建并保存视频
        const request = req
        const newVideo = await new Video({
            title,
            avatar: avatarImage,
            hostName: username,
            hostID: _id,
            tags,
            description,
            videourl,
            coverurl,
            longer,
        }).save(); // 4. 加上分号

        // 5. 创建并保存统计数据
        const videostats = new Videostats({
            videoID: newVideo._id,
            tab: tags
        });
        await videostats.save(); // 6. 必须加上 await，否则数据可能存不进去
        // 7. 返回成功结果
        res.status(200).json({ message: '视频发布成功', data: newVideo });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: '服务器错误', error: error.message });
    }
};
// 获取视频列表
exports.GetVideoList = async (req, res) => {
    const { tab, pages = 1, pageSize = 12 } = req.query;
    try {
        if (tab == 1) {
            const videoList = await Videostats.find()
                .skip((pages - 1) * pageSize)
                .limit(pageSize)
                .populate('videoID') // 核心代码：自动合并
                .sort({ createAT: -1 }); // 可以顺便排序
            const videocount = await Videostats.find().countDocuments()
            console.log(req.query)
            return res.status(200).json({ code: 201, message: '成功', data: videoList, videocount: videocount })
        } else {
            const videoList = await Videostats.find({ tab: tab })
                .skip((pages - 1) * pageSize)
                .limit(pageSize)
                .populate('videoID') // 核心代码：自动合并
                .sort({ createAT: -1 }); // 可以顺便排序
            const videocount = await Videostats.find({ tab }).countDocuments()
            console.log(req.query)
            return res.status(200).json({ code: 202, message: '成功', data: videoList, videocount: videocount, tab: tab })
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message });
    }
}
// 获取详细视频
exports.GetDetailVideo = async (req, res) => {
        const userid = req.user._id;
        const { videoID } = req.query;
        if(userid){
            try {
            const videodetail = await Videostats.find({ videoID: videoID })
                .populate('videoID') // 核心代码：自动合并
            const existingLike = await Like.findOne({ userId: userid, videoId: videoID });
            const existingCollect = await Collection.findOne({ userId: userid, videoId: videoID });
            const type = {
                islike: false,
                iscollect: false,
                isdislike: false,
                isdiscollect: false,
            }
            if (existingLike) {
                if (existingLike.type == 1) {
                    type.islike = true
                } else if (existingLike.type == -1) {
                    type.isdislike = true
                }
            }
            if (existingCollect) {
                if (existingCollect.type == 1) {
                    type.iscollect = true
                } else if (existingCollect.type == -1) {
                    type.isdiscollect = true
                }
            }
            res.status(200).json({ code: 200, message: '成功', data: videodetail, type: type })
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: error.message });
        }
    }else{
        try{
            const videodetail = await Videostats.find({ videoID: videoID })
                .populate('videoID') // 核心代码：自动合并
            res.status(200).json({ code: 200, message: '成功', data: videodetail, type: type })
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: error.message });
        }
    }
    
}

// 保存观看记录 - 核心功能：正确处理倍速下的进度记录
exports.SaveWatchProgress = async (req, res) => {
    try {
        const { _id: userID } = req.user; // 从JWT获取用户ID
        const { videoID, currentTime, duration, playbackRate = 1 } = req.body;

        if (!videoID || currentTime === undefined || !duration) {
            return res.status(400).json({
                error: '缺少必要字段: videoID, currentTime, duration'
            });
        }

        // currentTime 是视频的实际内容时长（秒数），已正确处理倍速
        // playbackRate 只是记录当前倍速，不影响进度计算

        const isCompleted = currentTime >= duration * 0.95; // 看完95%视频视为已完成

        const watchRecord = await WatchHistory.findOneAndUpdate(
            { userID, videoID },
            {
                currentTime: Math.min(currentTime, duration), // 防止超过视频时长
                duration,
                playbackRate,
                isCompleted,
                lastWatchedAt: new Date(),
                $inc: { totalWatchDuration: Math.max(0, currentTime) } // 累计观看时长
            },
            { upsert: true, new: true } // 如果不存在则创建
        );

        res.status(200).json({
            message: '观看进度保存成功',
            data: {
                currentTime: watchRecord.currentTime,
                isCompleted: watchRecord.isCompleted,
                lastWatchedAt: watchRecord.lastWatchedAt
            }
        });
    } catch (error) {
        console.error('SaveWatchProgress error:', error);
        res.status(500).json({ error: error.message });
    }
};

// 获取观看记录
exports.GetWatchProgress = async (req, res) => {
    try {
        const { _id: userID } = req.user;
        const { videoID } = req.query;

        if (!videoID) {
            return res.status(400).json({ error: '缺少videoID' });
        }

        const watchRecord = await WatchHistory.findOne({ userID, videoID });

        if (!watchRecord) {
            // 没有观看记录，返回0秒
            return res.status(200).json({
                data: {
                    watchRecord: watchRecord,
                    currentTime: 0,
                    playbackRate: 1,
                    isCompleted: false
                }
            });
        }

        res.status(200).json({
            data: {
                currentTime: watchRecord.currentTime,
                playbackRate: watchRecord.playbackRate,
                isCompleted: watchRecord.isCompleted,
                lastWatchedAt: watchRecord.lastWatchedAt,
                totalWatchDuration: watchRecord.totalWatchDuration
            }
        });
    } catch (error) {
        console.error('GetWatchProgress error:', error);
        res.status(500).json({ error: error.message });
    }
};

// 获取用户最近观看的视频列表
exports.GetRecentWatchedVideos = async (req, res) => {
    try {
        const { _id: userID } = req.user;
        const { limit = 10, skip = 0 } = req.query;

        const recentVideos = await WatchHistory.find({ userID })
            .populate('videoID')
            .sort({ lastWatchedAt: -1 })
            .limit(parseInt(limit))
            .skip(parseInt(skip));

        const total = await WatchHistory.countDocuments({ userID });

        res.status(200).json({
            data: recentVideos,
            total
        });
    } catch (error) {
        console.error('GetRecentWatchedVideos error:', error);
        res.status(500).json({ error: error.message });
    }
}

// 切换视频喜欢状态
exports.likevideo = async (req, res) => {
    try {
        // 1. 获取用户ID和视频ID
        const userid = req.user._id;
        const videoid = req.body.videoId;

        // 2. 查找是否已经存在点赞记录
        const existingLike = await Like.findOne({ userId: userid, videoId: videoid });

        // 3. 查找视频统计信息
        const videodetail = await Videostats.findOne({ videoID: videoid });

        // 初始化返回的类型状态
        let type = {
            islike: false , // 确保初始化这个字段
            isdislike:false
        };

        if (existingLike) {
            // --- 情况 A: 记录已存在，执行更新逻辑 ---
            if (existingLike.type === 1) {
                // 取消点赞 (1 -> -1)
                existingLike.type = -1;
                type.isdislike = true;
            } else {
                // 重新点赞 (-1 -> 1)
                existingLike.type = 1;
                type.islike = true;
            }
            // 保存更改
            await existingLike.save();

            // 更新点赞计数
            if (videodetail) {
                videodetail.likeCount = await Like.countDocuments({ videoId: videoid, type: 1 });
                await videodetail.save(); // 记得保存视频统计信息
            }
        } else {
            // --- 情况 B: 记录不存在，执行新增逻辑 ---
            // 修复点：不要使用 'const res'，直接使用 'new Like' 并保存
            const newLikeRecord = new Like({
                userId: userid,      // 确保字段名与 Schema 一致
                videoId: videoid,    // 确保字段名与 Schema 一致
                type: 1
            });

            await newLikeRecord.save();

            type.islike = true; // 新增时通常视为点赞状态

            // 更新视频统计信息
            if (videodetail) {
                videodetail.likeCount = await Like.countDocuments({ videoId: videoid, type: 1 });
                await videodetail.save();
            }
        }

        // 4. 统一返回结果
        // 修复点：这里的 res 是 express 的响应对象，没有被遮蔽
        return res.status(200).json({
            type: type,
            likecount: videodetail ? videodetail.likeCount : 0
        });

    } catch (error) {
        console.error('likevideo error:', error);
        // 专门处理重复键错误，返回更友好的提示
        if (error.code === 11000) {
            return res.status(400).json({ error: "点赞记录已存在或数据重复" });
        }
        return res.status(500).json({ error: error.message });
    }
}

// 切换视频收藏状态
exports.collectvideo = async (req, res) => {
    try {
        // 1. 获取用户ID和视频ID
        const userid = req.user._id;
        const videoid = req.body.videoId;

        // 2. 查找是否已经存在收藏记录
        const existingCollect = await Collection.findOne({ userId: userid, videoId: videoid });

        // 3. 查找视频统计信息
        const videodetail = await Videostats.findOne({ videoID: videoid });

        // 初始化返回的类型状态
        let type = {
            iscollect: false,
            isdiscollect: false
        };

        if (existingCollect) {
            // --- 情况 A: 记录已存在，执行更新逻辑 ---
            if (existingCollect.type === 1) {
                // 取消收藏 (1 -> -1)
                existingCollect.type = -1;
                type.isdiscollect = true;
            } else {
                // 重新收藏 (-1 -> 1)
                existingCollect.type = 1;
                type.iscollect = true;
            }
            // 保存更改
            await existingCollect.save();

            // 更新收藏计数
            if (videodetail) {
                videodetail.collectionCount = await Collection.countDocuments({ videoId: videoid, type: 1 });
                await videodetail.save(); // 记得保存视频统计信息
            }

        } else {
            // --- 情况 B: 记录不存在，执行新增逻辑 ---
            const newCollectRecord = new Collection({
                userId: userid,      // 确保字段名与 Schema 一致
                videoId: videoid,    // 确保字段名与 Schema 一致
                type: 1
            });

            await newCollectRecord.save();

            type.iscollect = true;

            // 更新视频统计信息
            if (videodetail) {
                videodetail.collectionCount = await Collection.countDocuments({ videoId: videoid, type: 1 });
                await videodetail.save();
            }
        }

        // 4. 统一返回结果
        return res.status(200).json({
            type: type,
            collectcount: videodetail ? videodetail.collectionCount : 0
        });

    } catch (error) {
        console.error('collectvideo error:', error);
        // 专门处理重复键错误，返回更友好的提示
        if (error.code === 11000) {
            return res.status(400).json({ error: "收藏记录已存在或数据重复" });
        }
        return res.status(500).json({ error: error.message });
    }
}
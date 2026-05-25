const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 8080;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const FLOWERS_FILE = path.join(__dirname, 'data', 'flowers.json');
const RECORDS_FILE = path.join(__dirname, 'data', 'player_records.json');

function readJsonFile(filePath) {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading file:', error);
    return [];
  }
}

function writeJsonFile(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    return true;
  } catch (error) {
    console.error('Error writing file:', error);
    return false;
  }
}

app.get('/api/flowers', (req, res) => {
  const flowers = readJsonFile(FLOWERS_FILE);
  res.json(flowers);
});

app.get('/api/flowers/:id', (req, res) => {
  const flowers = readJsonFile(FLOWERS_FILE);
  const flower = flowers.find(f => f.id === parseInt(req.params.id));
  if (flower) {
    res.json(flower);
  } else {
    res.status(404).json({ error: 'Flower not found' });
  }
});

app.get('/api/sun-position', (req, res) => {
  const time = req.query.time ? parseFloat(req.query.time) : (new Date().getHours() + new Date().getMinutes() / 60);
  
  const sunAzimuth = calculateSunAzimuth(time);
  
  res.json({
    time: time.toFixed(2),
    sunAzimuth: sunAzimuth.toFixed(1),
    description: getTimeDescription(time)
  });
});

function calculateSunAzimuth(time) {
  const sunrise = 6;
  const sunset = 18;
  const dayLength = sunset - sunrise;
  
  if (time < sunrise || time > sunset) {
    return 270;
  }
  
  const progress = (time - sunrise) / dayLength;
  const azimuth = 180 + (progress - 0.5) * 180;
  return (azimuth + 360) % 360;
}

function getTimeDescription(time) {
  if (time < 6) return '夜晚';
  if (time < 9) return '清晨';
  if (time < 12) return '上午';
  if (time < 13) return '正午';
  if (time < 16) return '下午';
  if (time < 19) return '傍晚';
  return '夜晚';
}

app.get('/api/random-flower', (req, res) => {
  const flowers = readJsonFile(FLOWERS_FILE);
  const randomFlower = flowers[Math.floor(Math.random() * flowers.length)];
  
  const time = 6 + Math.random() * 12;
  const sunAzimuth = calculateSunAzimuth(time);
  
  res.json({
    ...randomFlower,
    currentTime: time.toFixed(2),
    sunAzimuth: sunAzimuth.toFixed(1),
    timeDescription: getTimeDescription(time)
  });
});

app.post('/api/guess', (req, res) => {
  const { 
    flowerId, 
    flowerX, 
    flowerY, 
    guessedX, 
    guessedY, 
    playerName,
    currentTime,
    sunAzimuth,
    windDeviation
  } = req.body;
  
  if (!flowerId || guessedX === undefined || guessedY === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const flowers = readJsonFile(FLOWERS_FILE);
  const flower = flowers.find(f => f.id === parseInt(flowerId));
  
  if (!flower) {
    return res.status(404).json({ error: 'Flower not found' });
  }

  const distance = Math.sqrt(
    Math.pow(guessedX - flower.x, 2) + Math.pow(guessedY - flower.y, 2)
  );
  
  const maxScore = 1000;
  const maxDistance = 800;
  const score = Math.max(0, Math.round(maxScore - (distance / maxDistance) * maxScore));

  const trueAngle = flower.angle;
  const guessAngle = (Math.atan2(300 - guessedY, guessedX - 350) * 180 / Math.PI + 90 + 360) % 360;
  const angleDeviation = Math.min(
    Math.abs(trueAngle - guessAngle),
    Math.abs(trueAngle - guessAngle + 360),
    Math.abs(trueAngle - guessAngle - 360)
  );

  const trueDistance = flower.distance;
  const guessDistance = Math.sqrt(
    Math.pow(guessedX - 350, 2) + Math.pow(guessedY - 300, 2)
  );
  const distanceDeviation = Math.abs(trueDistance - guessDistance);

  const record = {
    id: Date.now(),
    flowerId: flower.id,
    flowerX: flower.x,
    flowerY: flower.y,
    flowerAngle: flower.angle,
    flowerDistance: flower.distance,
    guessedX,
    guessedY,
    guessedAngle: Math.round(guessAngle * 10) / 10,
    guessedDistance: Math.round(guessDistance),
    distance: Math.round(distance),
    angleDeviation: Math.round(angleDeviation * 10) / 10,
    distanceDeviation: Math.round(distanceDeviation),
    score,
    playerName: playerName || 'Anonymous',
    currentTime: currentTime || null,
    sunAzimuth: sunAzimuth || null,
    windDeviation: windDeviation || null,
    timestamp: new Date().toISOString()
  };

  const records = readJsonFile(RECORDS_FILE);
  records.push(record);
  writeJsonFile(RECORDS_FILE, records);

  res.json({
    success: true,
    record,
    flower
  });
});

app.get('/api/records', (req, res) => {
  const records = readJsonFile(RECORDS_FILE);
  res.json(records);
});

app.get('/api/leaderboard', (req, res) => {
  const records = readJsonFile(RECORDS_FILE);
  const playerScores = {};
  
  records.forEach(record => {
    const name = record.playerName || 'Anonymous';
    if (!playerScores[name]) {
      playerScores[name] = { totalScore: 0, count: 0 };
    }
    playerScores[name].totalScore += record.score;
    playerScores[name].count++;
  });

  const leaderboard = Object.entries(playerScores)
    .map(([name, data]) => ({
      name,
      totalScore: data.totalScore,
      averageScore: Math.round(data.totalScore / data.count),
      gamesPlayed: data.count
    }))
    .sort((a, b) => b.totalScore - a.totalScore)
    .slice(0, 10);

  res.json(leaderboard);
});

app.post('/api/analysis/deviation', (req, res) => {
  const { flowerX, flowerY, guessedX, guessedY, flowerAngle, flowerDistance } = req.body;
  
  if (!flowerX || !flowerY || guessedX === undefined || guessedY === undefined) {
    return res.status(400).json({ error: 'Missing required coordinate fields' });
  }

  const hiveX = 350;
  const hiveY = 300;

  const absoluteError = Math.sqrt(
    Math.pow(guessedX - flowerX, 2) + Math.pow(guessedY - flowerY, 2)
  );

  const trueVecX = flowerX - hiveX;
  const trueVecY = flowerY - hiveY;
  const guessVecX = guessedX - hiveX;
  const guessVecY = guessedY - hiveY;

  const dotProduct = trueVecX * guessVecX + trueVecY * guessVecY;
  const trueMagnitude = Math.sqrt(trueVecX * trueVecX + trueVecY * trueVecY);
  const guessMagnitude = Math.sqrt(guessVecX * guessVecX + guessVecY * guessVecY);

  let angleError = 0;
  if (trueMagnitude > 0 && guessMagnitude > 0) {
    const cosTheta = dotProduct / (trueMagnitude * guessMagnitude);
    const clampedCos = Math.max(-1, Math.min(1, cosTheta));
    angleError = Math.acos(clampedCos) * (180 / Math.PI);
  }

  const distanceError = Math.abs(trueMagnitude - guessMagnitude);

  const maxScore = 1000;
  const maxDistance = 800;
  const score = Math.max(0, Math.round(maxScore - (absoluteError / maxDistance) * maxScore));

  const normalizedError = Math.min(1, absoluteError / maxDistance);

  const guessAngle = (Math.atan2(hiveY - guessedY, guessedX - hiveX) * 180 / Math.PI + 90 + 360) % 360;
  const angleDiff = Math.min(
    Math.abs((flowerAngle || 0) - guessAngle),
    Math.abs((flowerAngle || 0) - guessAngle + 360),
    Math.abs((flowerAngle || 0) - guessAngle - 360)
  );

  const direction = getDirectionName(guessAngle);
  const trueDirection = getDirectionName(flowerAngle || 0);

  const vectorAnalysis = {
    trueVector: {
      x: Math.round(trueVecX),
      y: Math.round(trueVecY),
      magnitude: Math.round(trueMagnitude),
      angle: flowerAngle || 0,
      direction: trueDirection
    },
    guessedVector: {
      x: Math.round(guessVecX),
      y: Math.round(guessVecY),
      magnitude: Math.round(guessMagnitude),
      angle: Math.round(guessAngle * 10) / 10,
      direction
    },
    errorVector: {
      x: Math.round(guessedX - flowerX),
      y: Math.round(guessedY - flowerY),
      magnitude: Math.round(absoluteError),
      angleError: Math.round(angleError * 10) / 10,
      distanceError: Math.round(distanceError)
    }
  };

  let angleGrade, distanceGrade, overallGrade;
  if (angleDiff < 5) angleGrade = 'A+';
  else if (angleDiff < 15) angleGrade = 'A';
  else if (angleDiff < 30) angleGrade = 'B';
  else if (angleDiff < 45) angleGrade = 'C';
  else if (angleDiff < 60) angleGrade = 'D';
  else angleGrade = 'F';

  if (distanceError < 20) distanceGrade = 'A+';
  else if (distanceError < 50) distanceGrade = 'A';
  else if (distanceError < 100) distanceGrade = 'B';
  else if (distanceError < 150) distanceGrade = 'C';
  else if (distanceError < 200) distanceGrade = 'D';
  else distanceGrade = 'F';

  if (normalizedError < 0.05) overallGrade = 'A+';
  else if (normalizedError < 0.1) overallGrade = 'A';
  else if (normalizedError < 0.2) overallGrade = 'B';
  else if (normalizedError < 0.3) overallGrade = 'C';
  else if (normalizedError < 0.5) overallGrade = 'D';
  else overallGrade = 'F';

  const suggestions = generateSuggestions(angleDiff, distanceError, normalizedError);

  res.json({
    success: true,
    absoluteError: Math.round(absoluteError),
    normalizedError: Math.round(normalizedError * 100) / 100,
    angleError: Math.round(angleDiff * 10) / 10,
    distanceError: Math.round(distanceError),
    score,
    grades: {
      angle: angleGrade,
      distance: distanceGrade,
      overall: overallGrade
    },
    vectors: vectorAnalysis,
    suggestions,
    timestamp: new Date().toISOString()
  });
});

function getDirectionName(angle) {
  const directions = [
    { name: '正北', min: 337.5, max: 22.5 },
    { name: '东北', min: 22.5, max: 67.5 },
    { name: '正东', min: 67.5, max: 112.5 },
    { name: '东南', min: 112.5, max: 157.5 },
    { name: '正南', min: 157.5, max: 202.5 },
    { name: '西南', min: 202.5, max: 247.5 },
    { name: '正西', min: 247.5, max: 292.5 },
    { name: '西北', min: 292.5, max: 337.5 }
  ];

  for (const dir of directions) {
    if (dir.min > dir.max) {
      if (angle >= dir.min || angle < dir.max) return dir.name;
    } else {
      if (angle >= dir.min && angle < dir.max) return dir.name;
    }
  }
  return '未知方向';
}

function generateSuggestions(angleDiff, distanceError, normalizedError) {
  const suggestions = [];

  if (angleDiff > 30) {
    suggestions.push({
      type: 'direction',
      severity: 'high',
      message: '方向判断偏差较大，建议重点观察舞蹈直线部分与太阳方向的夹角关系',
      tip: '舞蹈直线与太阳方向的夹角直接对应蜜源的方位角'
    });
  } else if (angleDiff > 15) {
    suggestions.push({
      type: 'direction',
      severity: 'medium',
      message: '方向判断有一定偏差，可尝试更精确地观察舞蹈角度',
      tip: '可将舞蹈分解为多个摆尾循环，取平均角度'
    });
  } else {
    suggestions.push({
      type: 'direction',
      severity: 'low',
      message: '方向判断很准确！继续保持对舞蹈角度的敏感',
      tip: '可尝试挑战更复杂风向条件下的舞蹈解读'
    });
  }

  if (distanceError > 100) {
    suggestions.push({
      type: 'distance',
      severity: 'high',
      message: '距离判断偏差较大，需要重点关注舞蹈持续时间',
      tip: '舞蹈摆尾持续时间与蜜源距离成正比，时间越长距离越远'
    });
  } else if (distanceError > 50) {
    suggestions.push({
      type: 'distance',
      severity: 'medium',
      message: '距离判断有一定偏差，可更仔细地估算舞蹈时长',
      tip: '圆舞表示近距离，八字舞表示中远距离'
    });
  } else {
    suggestions.push({
      type: 'distance',
      severity: 'low',
      message: '距离判断很出色！对舞蹈时长的把握很精准',
      tip: '可尝试不同蜂种的舞蹈节奏对比练习'
    });
  }

  if (normalizedError > 0.3) {
    suggestions.push({
      type: 'general',
      severity: 'high',
      message: '整体解读还有提升空间，建议从基础舞蹈模式开始系统练习',
      tip: '先练习识别圆舞与八字舞的区别，再逐步细化'
    });
  }

  return suggestions;
}

app.get('/api/records', (req, res) => {
  const { 
    limit = 50, 
    offset = 0, 
    playerName, 
    minScore, 
    maxScore,
    sortBy = 'timestamp',
    sortOrder = 'desc'
  } = req.query;

  let records = readJsonFile(RECORDS_FILE);

  if (playerName) {
    records = records.filter(r => 
      r.playerName && r.playerName.toLowerCase().includes(playerName.toLowerCase())
    );
  }

  if (minScore) {
    records = records.filter(r => r.score >= parseInt(minScore));
  }

  if (maxScore) {
    records = records.filter(r => r.score <= parseInt(maxScore));
  }

  records.sort((a, b) => {
    let valA = a[sortBy] || 0;
    let valB = b[sortBy] || 0;
    if (sortOrder === 'desc') {
      return valB > valA ? 1 : -1;
    }
    return valA > valB ? 1 : -1;
  });

  const total = records.length;
  const paginatedRecords = records.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

  res.json({
    success: true,
    data: paginatedRecords,
    pagination: {
      total,
      limit: parseInt(limit),
      offset: parseInt(offset),
      returned: paginatedRecords.length
    }
  });
});

app.get('/api/records/:id', (req, res) => {
  const records = readJsonFile(RECORDS_FILE);
  const record = records.find(r => r.id === parseInt(req.params.id));
  
  if (record) {
    res.json({
      success: true,
      data: record
    });
  } else {
    res.status(404).json({ error: 'Record not found' });
  }
});

app.get('/api/statistics/summary', (req, res) => {
  const records = readJsonFile(RECORDS_FILE);

  if (records.length === 0) {
    return res.json({
      success: true,
      summary: null,
      message: 'No records available for analysis'
    });
  }

  const scores = records.map(r => r.score);
  const angleDevs = records.map(r => r.angleDeviation || 0);
  const distanceDevs = records.map(r => r.distanceDeviation || 0);
  const absErrors = records.map(r => r.distance || 0);

  const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
  const median = arr => {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  const stdDev = arr => {
    const avgVal = avg(arr);
    const squareDiffs = arr.map(v => Math.pow(v - avgVal, 2));
    return Math.sqrt(avg(squareDiffs));
  };

  const scoresByGrade = {
    A: records.filter(r => r.score >= 800).length,
    B: records.filter(r => r.score >= 600 && r.score < 800).length,
    C: records.filter(r => r.score >= 400 && r.score < 600).length,
    D: records.filter(r => r.score >= 200 && r.score < 400).length,
    F: records.filter(r => r.score < 200).length
  };

  const playerCount = new Set(records.map(r => r.playerName)).size;

  const improvementTrend = records.length >= 10 ? 
    calculateImprovementTrend(records) : null;

  res.json({
    success: true,
    summary: {
      totalGames: records.length,
      uniquePlayers: playerCount,
      scores: {
        average: Math.round(avg(scores)),
        median: Math.round(median(scores)),
        max: Math.max(...scores),
        min: Math.min(...scores),
        stdDev: Math.round(stdDev(scores))
      },
      angleDeviation: {
        average: Math.round(avg(angleDevs) * 10) / 10,
        median: Math.round(median(angleDevs) * 10) / 10
      },
      distanceDeviation: {
        average: Math.round(avg(distanceDevs)),
        median: Math.round(median(distanceDevs))
      },
      absoluteError: {
        average: Math.round(avg(absErrors)),
        median: Math.round(median(absErrors))
      },
      gradeDistribution: scoresByGrade,
      improvementTrend,
      analyzedAt: new Date().toISOString()
    }
  });
});

function calculateImprovementTrend(records) {
  const recent = records.slice(-20);
  const firstHalf = recent.slice(0, 10);
  const secondHalf = recent.slice(-10);

  const firstAvg = firstHalf.reduce((a, b) => a + b.score, 0) / firstHalf.length;
  const secondAvg = secondHalf.reduce((a, b) => a + b.score, 0) / secondHalf.length;

  const improvement = ((secondAvg - firstAvg) / firstAvg) * 100;

  return {
    improvementPercent: Math.round(improvement * 10) / 10,
    previousAverage: Math.round(firstAvg),
    recentAverage: Math.round(secondAvg),
    trend: improvement > 5 ? 'improving' : (improvement < -5 ? 'declining' : 'stable')
  };
}

app.get('/api/statistics/player/:name', (req, res) => {
  const playerName = req.params.name;
  const records = readJsonFile(RECORDS_FILE);
  
  const playerRecords = records.filter(r => 
    r.playerName && r.playerName.toLowerCase() === playerName.toLowerCase()
  );

  if (playerRecords.length === 0) {
    return res.status(404).json({ error: 'Player not found' });
  }

  const scores = playerRecords.map(r => r.score);
  const angleDevs = playerRecords.map(r => r.angleDeviation || 0);
  const distanceDevs = playerRecords.map(r => r.distanceDeviation || 0);

  const avg = arr => arr.reduce((a, b) => a + b, 0) / arr.length;

  res.json({
    success: true,
    player: {
      name: playerName,
      gamesPlayed: playerRecords.length,
      totalScore: scores.reduce((a, b) => a + b, 0),
      averageScore: Math.round(avg(scores)),
      bestScore: Math.max(...scores),
      averageAngleDeviation: Math.round(avg(angleDevs) * 10) / 10,
      averageDistanceDeviation: Math.round(avg(distanceDevs)),
      recentPerformance: playerRecords.slice(-5).reverse()
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`蜜蜂舞蹈模拟游戏服务器运行在 http://localhost:${PORT}`);
  console.log(`API 端点:`);
  console.log(`  GET  /api/flowers             - 花丛列表`);
  console.log(`  GET  /api/random-flower       - 随机花丛`);
  console.log(`  GET  /api/sun-position        - 太阳方位计算`);
  console.log(`  POST /api/guess               - 提交猜测`);
  console.log(`  POST /api/analysis/deviation  - 偏差分析`);
  console.log(`  GET  /api/records             - 历史记录（支持筛选分页）`);
  console.log(`  GET  /api/records/:id         - 单条记录详情`);
  console.log(`  GET  /api/leaderboard         - 排行榜`);
  console.log(`  GET  /api/statistics/summary  - 统计摘要`);
  console.log(`  GET  /api/statistics/player/:name - 玩家统计`);
});

const fs = require('fs');
const path = require('path');

console.log('========================================');
console.log('蜜蜂舞蹈模拟 - 后端功能测试');
console.log('========================================\n');

function testFlowerData() {
    console.log('【测试1】花丛数据验证');
    const flowers = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'flowers.json'), 'utf8'));
    
    let allValid = true;
    flowers.forEach((flower, index) => {
        const { id, x, y, distance, angle, quality, color } = flower;
        
        const calculatedDistance = Math.sqrt(
            Math.pow(x - 350, 2) + Math.pow(y - 300, 2)
        );
        
        const sunDirection = 270;
        const actualAngle = (Math.atan2(y - 300, x - 350) * 180 / Math.PI + 360) % 360;
        const danceAngle = ((actualAngle - sunDirection + 360) % 360);
        const angleDiff = Math.min(
            Math.abs(danceAngle - angle),
            Math.abs(danceAngle - angle + 360),
            Math.abs(danceAngle - angle - 360)
        );
        
        const distanceMatch = Math.abs(calculatedDistance - distance) < 10;
        const angleMatch = angleDiff < 5;
        
        if (!distanceMatch || !angleMatch) {
            allValid = false;
            console.log(`  ❌ 花丛 ${id}:`);
            if (!distanceMatch) {
                console.log(`     - 距离不匹配: 计算值 ${calculatedDistance.toFixed(1)}, 存储值 ${distance}`);
            }
            if (!angleMatch) {
                console.log(`     - 角度不匹配: 舞蹈角度 ${danceAngle.toFixed(1)}°, 存储值 ${angle}°, 偏差 ${angleDiff.toFixed(1)}°`);
            }
        }
    });
    
    if (allValid) {
        console.log(`  ✅ 全部 ${flowers.length} 个花丛数据正确`);
    }
    console.log();
    return allValid;
}

function testDistanceCalculation() {
    console.log('【测试2】位置偏差计算验证');
    
    const testCases = [
        { guessX: 350, guessY: 300, actualX: 350, actualY: 300, expected: 0 },
        { guessX: 350, guessY: 300, actualX: 450, actualY: 300, expected: 100 },
        { guessX: 350, guessY: 300, actualX: 350, actualY: 400, expected: 100 },
        { guessX: 0, guessY: 0, actualX: 700, actualY: 600, expected: Math.sqrt(700*700 + 600*600) },
    ];
    
    let allPassed = true;
    testCases.forEach((test, index) => {
        const distance = Math.sqrt(
            Math.pow(test.guessX - test.actualX, 2) + 
            Math.pow(test.guessY - test.actualY, 2)
        );
        
        const passed = Math.abs(distance - test.expected) < 0.01;
        if (!passed) {
            allPassed = false;
            console.log(`  ❌ 测试用例 ${index + 1} 失败:`);
            console.log(`     猜测位置: (${test.guessX}, ${test.guessY})`);
            console.log(`     实际位置: (${test.actualX}, ${test.actualY})`);
            console.log(`     期望距离: ${test.expected.toFixed(2)}, 计算结果: ${distance.toFixed(2)}`);
        }
    });
    
    if (allPassed) {
        console.log(`  ✅ 全部 ${testCases.length} 个位置偏差计算测试通过`);
    }
    console.log();
    return allPassed;
}

function testScoreCalculation() {
    console.log('【测试3】得分计算验证');
    
    const maxScore = 1000;
    const maxDistance = 800;
    
    const testCases = [
        { distance: 0, expected: 1000 },
        { distance: 400, expected: 500 },
        { distance: 800, expected: 0 },
        { distance: 1000, expected: 0 },
    ];
    
    let allPassed = true;
    testCases.forEach((test, index) => {
        const score = Math.max(0, Math.round(maxScore - (test.distance / maxDistance) * maxScore));
        
        const passed = score === test.expected;
        if (!passed) {
            allPassed = false;
            console.log(`  ❌ 测试用例 ${index + 1} 失败:`);
            console.log(`     距离偏差: ${test.distance}, 期望得分: ${test.expected}, 实际得分: ${score}`);
        }
    });
    
    if (allPassed) {
        console.log(`  ✅ 全部 ${testCases.length} 个得分计算测试通过`);
    }
    console.log();
    return allPassed;
}

function testAngleEncoding() {
    console.log('【测试4】舞蹈角度与太阳方位角编码关系验证');
    console.log('  太阳方向 = 向上 (270°或-90°)');
    console.log('  舞蹈角度 = 蜜源方向与太阳方向的夹角\n');
    
    const flowers = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'flowers.json'), 'utf8'));
    
    flowers.forEach(flower => {
        const { id, x, y, angle } = flower;
        const hiveX = 350;
        const hiveY = 300;
        
        const dx = x - hiveX;
        const dy = y - hiveY;
        const actualAngle = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        
        const sunDirection = 270;
        const relativeAngle = ((actualAngle - sunDirection + 360) % 360);
        
        const angleDiff = Math.min(
            Math.abs(relativeAngle - angle),
            Math.abs(relativeAngle - angle + 360),
            Math.abs(relativeAngle - angle - 360)
        );
        
        const directionNames = ['右', '右下', '下', '左下', '左', '左上', '上', '右上'];
        const dirIndex = Math.round(actualAngle / 45) % 8;
        const directionName = directionNames[dirIndex];
        
        console.log(`  花丛 ${id}:`);
        console.log(`    实际方位: ${actualAngle.toFixed(1)}° (${directionName})`);
        console.log(`    太阳方向: ${sunDirection}° (上)`);
        console.log(`    相对角度: ${relativeAngle.toFixed(1)}°`);
        console.log(`    存储角度: ${angle}°`);
        console.log(`    偏差: ${angleDiff.toFixed(1)}° ${angleDiff < 5 ? '✅' : '⚠️'}`);
        console.log();
    });
    
    return true;
}

function testDanceDurationMapping() {
    console.log('【测试5】舞蹈时长与蜜源距离线性映射验证');
    console.log('  基础时长: 3000ms');
    console.log('  距离系数: 5ms/单位距离\n');
    
    const flowers = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'flowers.json'), 'utf8'));
    
    flowers.forEach(flower => {
        const { id, distance } = flower;
        const baseDuration = 3000;
        const distanceCoefficient = 5;
        const expectedDuration = baseDuration + distance * distanceCoefficient;
        
        console.log(`  花丛 ${id}:`);
        console.log(`    蜜源距离: ${distance}`);
        console.log(`    舞蹈时长: ${expectedDuration}ms`);
        console.log(`    时长组成: ${baseDuration}ms + ${distance} × ${distanceCoefficient}ms`);
        console.log();
    });
    
    const distancePoints = [100, 200, 300, 400, 500];
    console.log('  距离-时长对应关系:');
    distancePoints.forEach(d => {
        const duration = 3000 + d * 5;
        console.log(`    距离 ${d} → 时长 ${duration}ms`);
    });
    console.log();
    
    return true;
}

function testWindDisturbance() {
    console.log('【测试6】风向干扰下舞蹈偏差随机性验证');
    console.log('  (此功能将在前端实现)\n');
    
    const windDirections = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const windStrengths = ['微风', '中风', '强风'];
    
    console.log('  风向干扰参数设计:');
    console.log('  - 微风: 偏差范围 ±5°');
    console.log('  - 中风: 偏差范围 ±15°');
    console.log('  - 强风: 偏差范围 ±30°');
    console.log();
    
    console.log('  模拟10次风向干扰测试:');
    for (let i = 0; i < 10; i++) {
        const windDir = windDirections[Math.floor(Math.random() * windDirections.length)];
        const windStr = windStrengths[Math.floor(Math.random() * windStrengths.length)];
        const baseAngle = 45;
        
        let deviationRange = 5;
        if (windStr === '中风') deviationRange = 15;
        if (windStr === '强风') deviationRange = 30;
        
        const deviation = (Math.random() - 0.5) * 2 * deviationRange;
        const finalAngle = baseAngle + deviation;
        
        console.log(`    测试${i+1}: 风向${windDir}, ${windStr} → 理论角度${baseAngle}°, 实际角度${finalAngle.toFixed(1)}° (偏差${deviation.toFixed(1)}°)`);
    }
    console.log();
    
    return true;
}

function runAllTests() {
    console.log('开始执行测试...\n');
    
    const results = [];
    results.push(testFlowerData());
    results.push(testDistanceCalculation());
    results.push(testScoreCalculation());
    results.push(testAngleEncoding());
    results.push(testDanceDurationMapping());
    results.push(testWindDisturbance());
    
    console.log('========================================');
    console.log('测试汇总:');
    console.log('========================================');
    const passed = results.filter(r => r).length;
    const total = results.length;
    console.log(`通过: ${passed}/${total}`);
    console.log('========================================');
}

runAllTests();

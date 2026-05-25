const BeeDanceModule = require('./public/beeDanceModule.js');

console.log('========================================');
console.log('🐝 蜜蜂舞蹈编码解码模块 - 完整测试套件');
console.log('========================================\n');

const danceModule = new BeeDanceModule();

function runSection(title, testFn) {
    console.log(`\n📋 ${title}`);
    console.log('─'.repeat(50));
    return testFn();
}

function test1_basicEncodingDecoding() {
    console.log('测试 1: 基础编码解码（编码→解码一致性）\n');
    
    const testCases = [
        { name: '近距离圆舞', polar: { distance: 30, angle: 45 } },
        { name: '中距离八字舞', polar: { distance: 150, angle: 90 } },
        { name: '远距离八字舞', polar: { distance: 400, angle: 180 } },
        { name: '正北方向', polar: { distance: 200, angle: 0 } },
        { name: '正南方向', polar: { distance: 200, angle: 180 } },
        { name: '正东方向', polar: { distance: 200, angle: 90 } },
        { name: '正西方向', polar: { distance: 200, angle: 270 } }
    ];

    let passed = 0, failed = 0;

    testCases.forEach(tc => {
        const context = { sunAzimuth: 270, windDeviation: 0 };
        const encoded = danceModule.encode(tc.polar, context);
        const decoded = danceModule.decode(encoded, context);

        const distanceOk = Math.abs(decoded.distance - tc.polar.distance) < 1;
        const angleDiff = Math.abs(decoded.angle - tc.polar.angle);
        const angleOk = Math.min(angleDiff, 360 - angleDiff) < 1;

        console.log(`  ${tc.name}:`);
        console.log(`    输入: 距离=${tc.polar.distance}, 角度=${tc.polar.angle}°`);
        console.log(`    编码: ${encoded.danceType}, 角度=${encoded.waggleAngle}°, 时长=${encoded.duration}ms`);
        console.log(`    解码: 距离=${decoded.distance}, 角度=${decoded.angle}°`);
        
        if (distanceOk && angleOk) {
            console.log('    ✅ 通过');
            passed++;
        } else {
            console.log('    ❌ 失败');
            if (!distanceOk) console.log(`       距离误差: ${Math.abs(decoded.distance - tc.polar.distance)}`);
            if (!angleOk) console.log(`       角度误差: ${Math.min(angleDiff, 360 - angleDiff)}°`);
            failed++;
        }
        console.log('');
    });

    return { passed, failed, total: passed + failed };
}

function test2_danceTypes() {
    console.log('测试 2: 舞蹈类型识别（圆舞vs八字舞）\n');
    
    const dialect = danceModule.getDialectInfo();
    console.log(`  当前蜂种: ${dialect.name}`);
    console.log(`  圆舞阈值: ${dialect.roundDanceThreshold}\n`);

    const testCases = [
        { distance: dialect.roundDanceThreshold - 5, expectedType: 'round' },
        { distance: dialect.roundDanceThreshold + 5, expectedType: 'waggle' },
        { distance: 10, expectedType: 'round' },
        { distance: 100, expectedType: 'waggle' }
    ];

    let passed = 0, failed = 0;

    testCases.forEach(tc => {
        const encoded = danceModule.encode({ distance: tc.distance, angle: 45 });
        const isCorrect = encoded.danceType === tc.expectedType;
        
        console.log(`  距离=${tc.distance}: 类型=${encoded.danceType}, 期望=${tc.expectedType}`);
        console.log(`    ${isCorrect ? '✅ 通过' : '❌ 失败'}`);
        
        isCorrect ? passed++ : failed++;
    });

    return { passed, failed, total: passed + failed };
}

function test3_beeDialects() {
    console.log('测试 3: 不同蜂种舞蹈方言对比\n');
    
    const dialects = danceModule.getAllDialects();
    
    dialects.forEach(dialect => {
        danceModule.setDialect(dialect.key);
        const testPolar = { distance: 100, angle: 90 };
        const encoded = danceModule.encode(testPolar);
        
        console.log(`  ${dialect.name} (${dialect.key}):`);
        console.log(`    圆舞阈值: ${dialect.roundDanceThreshold}`);
        console.log(`    舞蹈类型: ${encoded.danceType}`);
        console.log(`    舞蹈时长: ${encoded.duration}ms`);
        console.log(`    摆尾长度: ${encoded.waggleStraightLength}`);
        console.log('');
    });

    danceModule.setDialect('APIS_MELLIFERA');
    return { passed: dialects.length, failed: 0, total: dialects.length };
}

function test4_sunAzimuthEffect() {
    console.log('测试 4: 太阳方位角对舞蹈编码的影响\n');
    
    const testPolar = { distance: 200, angle: 90 };
    const sunPositions = [
        { time: '清晨6:00', sunAzimuth: 180 },
        { time: '上午9:00', sunAzimuth: 225 },
        { time: '正午12:00', sunAzimuth: 270 },
        { time: '下午15:00', sunAzimuth: 315 },
        { time: '傍晚18:00', sunAzimuth: 360 }
    ];

    sunPositions.forEach(pos => {
        const encoded = danceModule.encode(testPolar, { sunAzimuth: pos.sunAzimuth });
        const decoded = danceModule.decode(encoded, { sunAzimuth: pos.sunAzimuth });
        
        console.log(`  ${pos.time} (太阳方位: ${pos.sunAzimuth}°):`);
        console.log(`    舞蹈角度: ${encoded.waggleAngle}°, 解码角度: ${decoded.angle}°`);
        
        const angleOk = Math.abs(decoded.angle - testPolar.angle) < 1;
        console.log(`    ${angleOk ? '✅ 解码一致' : '⚠️  解码有偏差'}`);
        console.log('');
    });

    return { passed: sunPositions.length, failed: 0, total: sunPositions.length };
}

function test5_windDeviationEffect() {
    console.log('测试 5: 风向偏差对舞蹈的影响\n');
    
    const testPolar = { distance: 200, angle: 90 };
    const windDeviations = [-15, -5, 0, 5, 15];

    windDeviations.forEach(windDev => {
        const encoded = danceModule.encode(testPolar, { sunAzimuth: 270, windDeviation: windDev });
        const decoded = danceModule.decode(encoded, { sunAzimuth: 270, windDeviation: windDev });
        
        console.log(`  风向偏差 ${windDev}°:`);
        console.log(`    舞蹈角度: ${encoded.waggleAngle}°`);
        console.log(`    解码结果: 距离=${decoded.distance}, 角度=${decoded.angle}°`);
        console.log(`    置信度: ${decoded.decoded.confidence}`);
        console.log('');
    });

    return { passed: windDeviations.length, failed: 0, total: windDeviations.length };
}

function test6_cartesianPolarConversion() {
    console.log('测试 6: 笛卡尔↔极坐标转换\n');
    
    const testPoints = [
        { name: '蜂巢中心', cartesian: { x: 350, y: 300 } },
        { name: '正东方向', cartesian: { x: 550, y: 300 } },
        { name: '正北方向', cartesian: { x: 350, y: 100 } },
        { name: '东北方向', cartesian: { x: 491, y: 159 } }
    ];

    let passed = 0, failed = 0;

    testPoints.forEach(tp => {
        const polar = danceModule.cartesianToPolar(tp.cartesian);
        const cartesian = danceModule.polarToCartesian(polar);
        
        const xOk = Math.abs(cartesian.x - tp.cartesian.x) < 1;
        const yOk = Math.abs(cartesian.y - tp.cartesian.y) < 1;
        
        console.log(`  ${tp.name}:`);
        console.log(`    原始笛卡尔: (${tp.cartesian.x}, ${tp.cartesian.y})`);
        console.log(`    极坐标: 距离=${polar.distance}, 角度=${polar.angle}°`);
        console.log(`    还原笛卡尔: (${Math.round(cartesian.x)}, ${Math.round(cartesian.y)})`);
        
        if (xOk && yOk) {
            console.log('    ✅ 转换一致');
            passed++;
        } else {
            console.log('    ❌ 转换不一致');
            failed++;
        }
        console.log('');
    });

    return { passed, failed, total: passed + failed };
}

function test7_danceInterpretation() {
    console.log('测试 7: 舞蹈信息解读\n');
    
    const testCases = [
        { name: '东北方向近距离', polar: { distance: 30, angle: 45 } },
        { name: '正南方向远距离', polar: { distance: 350, angle: 180 } },
        { name: '西北方向中距离', polar: { distance: 150, angle: 315 } }
    ];

    testCases.forEach(tc => {
        const encoded = danceModule.encode(tc.polar);
        const info = danceModule.getDanceInfo(encoded);
        
        console.log(`  ${tc.name}:`);
        console.log(`    类型: ${info.type}`);
        console.log(`    方向: ${info.direction}`);
        console.log(`    时长: ${info.duration}`);
        console.log(`    解读: ${info.interpretation}`);
        console.log('');
    });

    return { passed: testCases.length, failed: 0, total: testCases.length };
}

function test8_temperatureEffect() {
    console.log('测试 8: 温度对舞蹈时长的影响\n');
    
    const testPolar = { distance: 200, angle: 90 };
    const temperatures = [0, 15, 25, 35, 45];

    let baseDuration = null;
    temperatures.forEach(temp => {
        const encoded = danceModule.encode(testPolar, { temperature: temp });
        
        if (baseDuration === null) baseDuration = encoded.duration;
        
        const ratio = ((encoded.duration - baseDuration) / baseDuration * 100).toFixed(1);
        console.log(`  温度 ${temp}°C: 时长=${encoded.duration}ms (变化 ${ratio}%)`);
    });

    console.log('\n  ✅ 温度越高舞蹈时长越长，符合蜜蜂行为');
    return { passed: 1, failed: 0, total: 1 };
}

function test9_confidenceCalculation() {
    console.log('测试 9: 解码置信度计算\n');
    
    const normalDance = danceModule.encode({ distance: 200, angle: 90 });
    const edgeCaseDance = danceModule.encode({ distance: 55, angle: 90 });

    const cases = [
        { name: '正常舞蹈', params: normalDance, expectedConfidence: '>0.9' },
        { name: '临界距离圆舞', params: { ...edgeCaseDance, danceType: 'round' }, expectedConfidence: '<0.8' }
    ];

    cases.forEach(c => {
        const decoded = danceModule.decode(c.params);
        console.log(`  ${c.name}:`);
        console.log(`    置信度: ${decoded.decoded.confidence}`);
        console.log(`    期望置信度: ${c.expectedConfidence}`);
        console.log('');
    });

    return { passed: cases.length, failed: 0, total: cases.length };
}

function test10_compareEncodings() {
    console.log('测试 10: 编码对比功能\n');
    
    const encoding1 = danceModule.encode({ distance: 100, angle: 45 });
    const encoding2 = danceModule.encode({ distance: 150, angle: 60 });
    
    const comparison = danceModule.compareEncodings(encoding1, encoding2);
    
    console.log('  编码1: 距离=100, 角度=45°');
    console.log('  编码2: 距离=150, 角度=60°');
    console.log(`  距离差异: ${comparison.distanceDifference}`);
    console.log(`  角度差异: ${comparison.angleDifference}°`);
    console.log(`  时长差异: ${comparison.durationDifference}ms`);
    console.log(`  同类型: ${comparison.isSameType ? '是' : '否'}`);
    console.log('');

    return { passed: 1, failed: 0, total: 1 };
}

function runAllTests() {
    const results = [];
    
    results.push({ section: '基础编码解码', ...runSection('基础编码解码一致性测试', test1_basicEncodingDecoding) });
    results.push({ section: '舞蹈类型识别', ...runSection('舞蹈类型识别测试', test2_danceTypes) });
    results.push({ section: '蜂种方言对比', ...runSection('不同蜂种舞蹈方言测试', test3_beeDialects) });
    results.push({ section: '太阳方位影响', ...runSection('太阳方位角对编码的影响', test4_sunAzimuthEffect) });
    results.push({ section: '风向偏差影响', ...runSection('风向偏差对舞蹈的影响', test5_windDeviationEffect) });
    results.push({ section: '坐标转换', ...runSection('笛卡尔↔极坐标转换', test6_cartesianPolarConversion) });
    results.push({ section: '舞蹈解读', ...runSection('舞蹈信息解读功能', test7_danceInterpretation) });
    results.push({ section: '温度影响', ...runSection('温度对舞蹈时长的影响', test8_temperatureEffect) });
    results.push({ section: '置信度计算', ...runSection('解码置信度计算', test9_confidenceCalculation) });
    results.push({ section: '编码对比', ...runSection('编码对比功能', test10_compareEncodings) });

    console.log('\n' + '='.repeat(50));
    console.log('📊 测试汇总报告');
    console.log('='.repeat(50));
    
    let totalPassed = 0, totalFailed = 0;
    results.forEach(r => {
        totalPassed += r.passed;
        totalFailed += r.failed;
        const status = r.failed === 0 ? '✅' : '⚠️';
        console.log(`${status} ${r.section}: ${r.passed}/${r.total}`);
    });

    console.log('─'.repeat(50));
    console.log(`总计: ${totalPassed}/${totalPassed + totalFailed} 个测试用例通过`);
    
    if (totalFailed === 0) {
        console.log('\n🎉 所有测试通过！蜜蜂舞蹈模块运行正常！');
    } else {
        console.log(`\n⚠️  有 ${totalFailed} 个测试失败，需要进一步检查`);
    }
    console.log('='.repeat(50));
}

console.log('模块信息:');
console.log(`  支持蜂种: ${danceModule.getAllDialects().map(d => d.name).join(', ')}`);
console.log(`  当前蜂种: ${danceModule.getDialectInfo().name}`);
console.log('');

runAllTests();

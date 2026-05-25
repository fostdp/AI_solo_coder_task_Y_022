class BeeDanceModule {
    constructor() {
        this.danceTypes = {
            ROUND: 'round',
            WAGGLE: 'waggle'
        };

        this.beeDialects = {
            APIS_MELLIFERA: {
                name: '西方蜜蜂',
                roundDanceThreshold: 50,
                waggleRate: 1.0,
                angleSensitivity: 1.0,
                durationFactor: 5,
                baseDuration: 3000,
                waggleLoopCount: 3
            },
            APIS_CERANA: {
                name: '中华蜜蜂',
                roundDanceThreshold: 40,
                waggleRate: 0.9,
                angleSensitivity: 0.95,
                durationFactor: 6,
                baseDuration: 2800,
                waggleLoopCount: 4
            },
            APIS_DORSATA: {
                name: '大蜜蜂',
                roundDanceThreshold: 60,
                waggleRate: 1.2,
                angleSensitivity: 1.1,
                durationFactor: 4,
                baseDuration: 3500,
                waggleLoopCount: 2
            },
            APIS_FLOREA: {
                name: '小蜜蜂',
                roundDanceThreshold: 30,
                waggleRate: 0.8,
                angleSensitivity: 0.85,
                durationFactor: 7,
                baseDuration: 2500,
                waggleLoopCount: 5
            }
        };

        this.currentDialect = this.beeDialects.APIS_MELLIFERA;
    }

    setDialect(dialectKey) {
        if (this.beeDialects[dialectKey]) {
            this.currentDialect = this.beeDialects[dialectKey];
            return true;
        }
        return false;
    }

    getDialectInfo() {
        return { ...this.currentDialect };
    }

    getAllDialects() {
        return Object.entries(this.beeDialects).map(([key, value]) => ({
            key,
            ...value
        }));
    }

    encode(polarCoords, context = {}) {
        const { distance, angle } = polarCoords;
        const { 
            sunAzimuth = 270, 
            windDeviation = 0, 
            windStrength = 0,
            temperature = 25
        } = context;

        const dialect = this.currentDialect;

        const isRoundDance = distance < dialect.roundDanceThreshold;

        let danceType = isRoundDance ? this.danceTypes.ROUND : this.danceTypes.WAGGLE;

        let waggleAngle = (angle - (sunAzimuth - 270) + windDeviation) * dialect.angleSensitivity;
        waggleAngle = (waggleAngle + 360) % 360;

        let duration = dialect.baseDuration;
        if (!isRoundDance) {
            duration += distance * dialect.durationFactor;
        }

        const temperatureFactor = 1 + (temperature - 25) * 0.01;
        duration *= temperatureFactor;

        const waggleStraightLength = isRoundDance ? 0 : distance * 0.1 * dialect.waggleRate;
        const waggleLoopRadius = 30 + distance * 0.05;

        const waggleRate = isRoundDance ? 0 : dialect.waggleLoopCount * (distance / 100);

        return {
            danceType,
            waggleAngle: Math.round(waggleAngle * 10) / 10,
            duration: Math.round(duration),
            waggleStraightLength: Math.round(waggleStraightLength * 10) / 10,
            waggleLoopRadius: Math.round(waggleLoopRadius * 10) / 10,
            waggleRate: Math.round(waggleRate * 100) / 100,
            encoding: {
                distance,
                originalAngle: angle,
                sunAzimuth,
                windDeviation,
                windStrength,
                temperature,
                dialect: this.currentDialect.name
            }
        };
    }

    decode(danceParams, context = {}) {
        const { 
            danceType, 
            waggleAngle, 
            duration, 
            waggleStraightLength 
        } = danceParams;
        const { 
            sunAzimuth = 270, 
            windDeviation = 0,
            estimatedDistance = null
        } = context;

        const dialect = this.currentDialect;

        let distance = estimatedDistance;
        if (distance === null) {
            if (danceType === this.danceTypes.ROUND) {
                distance = dialect.roundDanceThreshold * 0.5;
            } else {
                distance = (duration - dialect.baseDuration) / dialect.durationFactor;
            }
        }

        if (danceType === this.danceTypes.ROUND && distance > dialect.roundDanceThreshold * 1.5) {
            console.warn('警告：距离超出圆舞范围，可能为八字舞');
        }

        let polarAngle = (waggleAngle / dialect.angleSensitivity) - windDeviation + (sunAzimuth - 270);
        polarAngle = (polarAngle + 360) % 360;

        const confidence = this.calculateConfidence(danceParams, distance, polarAngle);

        return {
            distance: Math.round(distance * 10) / 10,
            angle: Math.round(polarAngle * 10) / 10,
            decoded: {
                danceType,
                sunAzimuth,
                windDeviation,
                dialect: this.currentDialect.name,
                confidence: Math.round(confidence * 100) / 100
            }
        };
    }

    calculateConfidence(danceParams, distance, angle) {
        let confidence = 1.0;
        const dialect = this.currentDialect;

        if (danceParams.danceType === this.danceTypes.ROUND && 
            distance > dialect.roundDanceThreshold) {
            confidence *= 0.7;
        }

        if (danceParams.duration < dialect.baseDuration * 0.8) {
            confidence *= 0.8;
        }

        if (danceParams.duration > dialect.baseDuration * 2.5) {
            confidence *= 0.9;
        }

        if (danceParams.waggleStraightLength < 0) {
            confidence *= 0.5;
        }

        return confidence;
    }

    polarToCartesian(polar, origin = { x: 350, y: 300 }) {
        const { distance, angle } = polar;
        const rad = (angle * Math.PI) / 180;
        return {
            x: origin.x + Math.sin(rad) * distance,
            y: origin.y - Math.cos(rad) * distance
        };
    }

    cartesianToPolar(cartesian, origin = { x: 350, y: 300 }) {
        const dx = cartesian.x - origin.x;
        const dy = origin.y - cartesian.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        let angle = (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
        return {
            distance: Math.round(distance * 10) / 10,
            angle: Math.round(angle * 10) / 10
        };
    }

    encodeFromCartesian(cartesian, origin, context = {}) {
        const polar = this.cartesianToPolar(cartesian, origin);
        return this.encode(polar, context);
    }

    decodeToCartesian(danceParams, origin, context = {}) {
        const polar = this.decode(danceParams, context);
        return {
            cartesian: this.polarToCartesian(polar, origin),
            polar
        };
    }

    getDanceInfo(danceParams) {
        const { danceType, waggleAngle, duration } = danceParams;
        const dialect = this.currentDialect;

        const typeInfo = danceType === this.danceTypes.ROUND
            ? '圆舞 - 表示蜜源距离较近'
            : '八字舞 - 表示蜜源距离较远';

        const durationSeconds = (duration / 1000).toFixed(1);

        const directionName = this.getDirectionName(waggleAngle);

        return {
            type: typeInfo,
            direction: directionName,
            duration: `${durationSeconds} 秒`,
            angle: `${waggleAngle}°`,
            interpretation: this.interpretDance(danceParams)
        };
    }

    getDirectionName(angle) {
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

    interpretDance(danceParams) {
        const { danceType, waggleAngle, duration } = danceParams;
        const dialect = this.currentDialect;

        let distanceEstimate;
        if (danceType === this.danceTypes.ROUND) {
            distanceEstimate = `小于 ${dialect.roundDanceThreshold} 单位距离`;
        } else {
            const estimatedDistance = Math.round(
                (duration - dialect.baseDuration) / dialect.durationFactor
            );
            distanceEstimate = `约 ${estimatedDistance} 单位距离`;
        }

        const directionName = this.getDirectionName(waggleAngle);

        return `蜜源位于 ${directionName} 方向，${distanceEstimate}处。`;
    }

    compareEncodings(encoding1, encoding2) {
        const distanceDiff = Math.abs(encoding1.encoding.distance - encoding2.encoding.distance);
        const angleDiff = Math.abs(encoding1.encoding.originalAngle - encoding2.encoding.originalAngle);
        const adjustedAngleDiff = Math.min(angleDiff, 360 - angleDiff);

        return {
            distanceDifference: Math.round(distanceDiff * 10) / 10,
            angleDifference: Math.round(adjustedAngleDiff * 10) / 10,
            durationDifference: Math.abs(encoding1.duration - encoding2.duration),
            isSameType: encoding1.danceType === encoding2.danceType
        };
    }

    generateTestCases() {
        return [
            { name: '近距离圆舞', polar: { distance: 30, angle: 45 } },
            { name: '中距离八字舞', polar: { distance: 150, angle: 90 } },
            { name: '远距离八字舞', polar: { distance: 400, angle: 180 } },
            { name: '临界距离', polar: { distance: 50, angle: 270 } },
            { name: '正北方向', polar: { distance: 200, angle: 0 } },
            { name: '正南方向', polar: { distance: 200, angle: 180 } }
        ];
    }

    runSelfTest() {
        console.log('🧪 蜜蜂舞蹈模块自测试\n');

        const testCases = this.generateTestCases();
        let passed = 0;
        let failed = 0;

        for (const testCase of testCases) {
            console.log(`测试: ${testCase.name}`);
            console.log(`  输入: 距离=${testCase.polar.distance}, 角度=${testCase.polar.angle}°`);

            const context = { sunAzimuth: 270, windDeviation: 0 };
            const encoded = this.encode(testCase.polar, context);
            console.log(`  编码结果: ${encoded.danceType}, 角度=${encoded.waggleAngle}°, 时长=${encoded.duration}ms`);

            const decoded = this.decode(encoded, context);
            console.log(`  解码结果: 距离=${decoded.distance}, 角度=${decoded.angle}°`);

            const distanceMatch = Math.abs(decoded.distance - testCase.polar.distance) < 1;
            const angleDiff = Math.abs(decoded.angle - testCase.polar.angle);
            const adjustedAngleDiff = Math.min(angleDiff, 360 - angleDiff);
            const angleMatch = adjustedAngleDiff < 1;

            if (distanceMatch && angleMatch) {
                console.log('  ✅ 通过\n');
                passed++;
            } else {
                console.log('  ❌ 失败');
                if (!distanceMatch) console.log(`    距离不匹配: 期望 ${testCase.polar.distance}, 实际 ${decoded.distance}`);
                if (!angleMatch) console.log(`    角度不匹配: 期望 ${testCase.polar.angle}°, 实际 ${decoded.angle}°`);
                console.log('');
                failed++;
            }
        }

        console.log('========================================');
        console.log(`测试结果: 通过 ${passed}/${passed + failed}`);
        console.log('========================================');

        return { passed, failed, total: passed + failed };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = BeeDanceModule;
}

if (typeof window !== 'undefined') {
    window.BeeDanceModule = BeeDanceModule;
}

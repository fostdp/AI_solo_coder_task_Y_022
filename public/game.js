class BeeDanceGame {
    constructor() {
        this.danceCanvas = document.getElementById('danceCanvas');
        this.danceCtx = this.danceCanvas.getContext('2d');
        this.mapCanvas = document.getElementById('mapCanvas');
        this.mapCtx = this.mapCanvas.getContext('2d');
        
        this.danceModule = new BeeDanceModule();
        
        this.currentFlower = null;
        this.currentEncoding = null;
        this.guessPosition = null;
        this.totalScore = 0;
        this.isDancing = false;
        this.animationFrame = null;
        this.gamePhase = 'waiting';
        
        this.hiveX = 350;
        this.hiveY = 300;
        
        this.currentTime = 12;
        this.sunAzimuth = 270;
        this.timeDescription = '正午';
        this.windDeviation = 0;
        this.temperature = 25;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.drawDanceCanvas();
        this.drawMapCanvas();
        this.loadLeaderboard();
        this.startNewRound();
    }

    setupEventListeners() {
        document.getElementById('newGameBtn').addEventListener('click', () => this.startNewRound());
        document.getElementById('playDanceBtn').addEventListener('click', () => this.playDance());
        document.getElementById('nextRoundBtn').addEventListener('click', () => this.startNewRound());
        this.mapCanvas.addEventListener('click', (e) => this.handleMapClick(e));
        
        document.getElementById('beeDialect').addEventListener('change', (e) => {
            this.danceModule.setDialect(e.target.value);
            console.log(`切换蜂种为: ${this.danceModule.getDialectInfo().name}`);
        });
    }

    generateEnvironmentalFactors() {
        this.windDeviation = (Math.random() - 0.5) * 20;
        this.temperature = 15 + Math.random() * 20;
        
        const timeOptions = [
            { time: 6, description: '清晨', sunAzimuth: 180 },
            { time: 9, description: '上午', sunAzimuth: 225 },
            { time: 12, description: '正午', sunAzimuth: 270 },
            { time: 15, description: '下午', sunAzimuth: 315 },
            { time: 18, description: '傍晚', sunAzimuth: 359 }
        ];
        const selectedTime = timeOptions[Math.floor(Math.random() * timeOptions.length)];
        this.currentTime = selectedTime.time + Math.random() * 2 - 1;
        this.sunAzimuth = selectedTime.sunAzimuth;
        this.timeDescription = selectedTime.description;
    }

    async startNewRound() {
        this.gamePhase = 'waiting';
        this.guessPosition = null;
        this.currentEncoding = null;
        
        document.getElementById('resultPanel').style.display = 'none';
        document.getElementById('guessStatus').textContent = '当前状态: 等待观察舞蹈...';
        document.getElementById('danceType').textContent = '舞蹈类型: 等待中...';
        document.getElementById('danceInterpretation').textContent = '';
        
        this.generateEnvironmentalFactors();
        
        try {
            const response = await fetch('/api/random-flower');
            this.currentFlower = await response.json();
            
            this.encodeDance();
            
            this.drawDanceCanvas();
            this.drawMapCanvas();
        } catch (error) {
            console.error('获取花丛信息失败:', error);
        }
    }

    encodeDance() {
        const polar = {
            distance: this.currentFlower.distance,
            angle: this.currentFlower.angle
        };
        
        const context = {
            sunAzimuth: this.sunAzimuth,
            windDeviation: this.windDeviation,
            temperature: this.temperature
        };
        
        this.currentEncoding = this.danceModule.encode(polar, context);
        
        const danceInfo = this.danceModule.getDanceInfo(this.currentEncoding);
        document.getElementById('danceInterpretation').textContent = 
            `🕐 ${this.timeDescription} | 📏 ${danceInfo.duration} | 🧭 ${danceInfo.direction}`;
    }

    playDance() {
        if (this.isDancing || !this.currentEncoding) return;
        
        this.isDancing = true;
        this.gamePhase = 'dancing';
        document.getElementById('guessStatus').textContent = 
            `当前状态: 观察舞蹈中... (${this.timeDescription}, ${this.danceModule.getDialectInfo().name})`;
        
        const danceInfo = this.danceModule.getDanceInfo(this.currentEncoding);
        document.getElementById('danceType').textContent = `舞蹈类型: ${danceInfo.type}`;

        this.animateDance();
    }

    animateDance() {
        const centerX = 200;
        const centerY = 200;
        const duration = this.currentEncoding.duration;
        const waggleAngle = (this.currentEncoding.waggleAngle * Math.PI) / 180;
        const isRoundDance = this.currentEncoding.danceType === 'round';
        
        let startTime = null;

        const animate = (timestamp) => {
            if (!startTime) startTime = timestamp;
            const elapsed = timestamp - startTime;
            const progress = elapsed / duration;

            if (progress >= 1) {
                this.isDancing = false;
                this.gamePhase = 'guessing';
                document.getElementById('guessStatus').textContent = 
                    `当前状态: 请点击地图标记位置！(${this.timeDescription})`;
                this.drawDanceCanvas();
                return;
            }

            this.drawDanceCanvas();

            if (isRoundDance) {
                this.drawRoundDance(centerX, centerY, progress);
            } else {
                this.drawWaggleDance(centerX, centerY, waggleAngle, progress);
            }

            this.animationFrame = requestAnimationFrame(animate);
        };

        this.animationFrame = requestAnimationFrame(animate);
    }

    drawRoundDance(centerX, centerY, progress) {
        const radius = 50;
        const angle = progress * Math.PI * 8;
        const beeX = centerX + Math.cos(angle) * radius;
        const beeY = centerY + Math.sin(angle) * radius;
        
        this.drawBee(beeX, beeY, angle + Math.PI / 2);
        
        this.danceCtx.strokeStyle = 'rgba(255, 200, 0, 0.3)';
        this.danceCtx.lineWidth = 2;
        this.danceCtx.beginPath();
        for (let i = 0; i <= progress * 8; i += 0.1) {
            const a = i * Math.PI;
            const x = centerX + Math.cos(a) * radius;
            const y = centerY + Math.sin(a) * radius;
            if (i === 0) this.danceCtx.moveTo(x, y);
            else this.danceCtx.lineTo(x, y);
        }
        this.danceCtx.stroke();
    }

    drawWaggleDance(centerX, centerY, angle, progress) {
        const waggleLength = this.currentEncoding.waggleStraightLength || 80;
        const loopRadius = 40;
        const cycleProgress = (progress * 4) % 1;
        
        let beeX, beeY, beeAngle;

        if (cycleProgress < 0.4) {
            const waggleProgress = cycleProgress / 0.4;
            beeX = centerX + Math.cos(angle) * waggleLength * (waggleProgress - 0.5);
            beeY = centerY + Math.sin(angle) * waggleLength * (waggleProgress - 0.5);
            beeAngle = angle;
            this.drawWagglePath(centerX, centerY, angle, waggleLength);
        } else if (cycleProgress < 0.7) {
            const loopProgress = (cycleProgress - 0.4) / 0.3;
            const startX = centerX + Math.cos(angle) * waggleLength / 2;
            const startY = centerY + Math.sin(angle) * waggleLength / 2;
            const loopAngle = angle + Math.PI / 2 + loopProgress * Math.PI;
            beeX = startX + Math.cos(loopAngle) * loopRadius;
            beeY = startY + Math.sin(loopAngle) * loopRadius;
            beeAngle = loopAngle + Math.PI / 2;
        } else {
            const loopProgress = (cycleProgress - 0.7) / 0.3;
            const startX = centerX - Math.cos(angle) * waggleLength / 2;
            const startY = centerY - Math.sin(angle) * waggleLength / 2;
            const loopAngle = angle - Math.PI / 2 + loopProgress * Math.PI;
            beeX = startX + Math.cos(loopAngle) * loopRadius;
            beeY = startY + Math.sin(loopAngle) * loopRadius;
            beeAngle = loopAngle + Math.PI / 2;
        }

        this.drawBee(beeX, beeY, beeAngle);
    }

    drawWagglePath(centerX, centerY, angle, length) {
        this.danceCtx.strokeStyle = 'rgba(255, 150, 0, 0.5)';
        this.danceCtx.lineWidth = 3;
        this.danceCtx.beginPath();
        this.danceCtx.moveTo(
            centerX - Math.cos(angle) * length / 2,
            centerY - Math.sin(angle) * length / 2
        );
        this.danceCtx.lineTo(
            centerX + Math.cos(angle) * length / 2,
            centerY + Math.sin(angle) * length / 2
        );
        this.danceCtx.stroke();

        const sunAngle = (this.sunAzimuth * Math.PI) / 180;
        const sunX = centerX + Math.cos(sunAngle) * 80;
        const sunY = centerY + Math.sin(sunAngle) * 80;
        
        this.danceCtx.fillStyle = '#FFD700';
        this.danceCtx.beginPath();
        this.danceCtx.arc(sunX, sunY, 12, 0, Math.PI * 2);
        this.danceCtx.fill();
        
        for (let i = 0; i < 8; i++) {
            const rayAngle = (i / 8) * Math.PI * 2;
            const rayX1 = sunX + Math.cos(rayAngle) * 15;
            const rayY1 = sunY + Math.sin(rayAngle) * 15;
            const rayX2 = sunX + Math.cos(rayAngle) * 22;
            const rayY2 = sunY + Math.sin(rayAngle) * 22;
            this.danceCtx.beginPath();
            this.danceCtx.moveTo(rayX1, rayY1);
            this.danceCtx.lineTo(rayX2, rayY2);
            this.danceCtx.strokeStyle = '#FFA500';
            this.danceCtx.lineWidth = 2;
            this.danceCtx.stroke();
        }
        
        this.danceCtx.fillStyle = '#333';
        this.danceCtx.font = 'bold 11px Arial';
        this.danceCtx.textAlign = 'center';
        this.danceCtx.fillText(`太阳 (${this.timeDescription})`, sunX, sunY - 30);
        this.danceCtx.font = '10px Arial';
        this.danceCtx.fillText(`${this.sunAzimuth.toFixed(0)}°`, sunX, sunY - 18);
    }

    drawBee(x, y, angle) {
        this.danceCtx.save();
        this.danceCtx.translate(x, y);
        this.danceCtx.rotate(angle);

        this.danceCtx.fillStyle = '#FFD700';
        this.danceCtx.beginPath();
        this.danceCtx.ellipse(0, 0, 15, 10, 0, 0, Math.PI * 2);
        this.danceCtx.fill();

        this.danceCtx.fillStyle = '#000';
        this.danceCtx.fillRect(-12, -3, 4, 6);
        this.danceCtx.fillRect(-4, -3, 4, 6);
        this.danceCtx.fillRect(4, -3, 4, 6);

        this.danceCtx.fillStyle = 'rgba(200, 230, 255, 0.7)';
        this.danceCtx.beginPath();
        this.danceCtx.ellipse(-5, -10, 8, 5, -0.3, 0, Math.PI * 2);
        this.danceCtx.fill();
        this.danceCtx.beginPath();
        this.danceCtx.ellipse(-5, 10, 8, 5, 0.3, 0, Math.PI * 2);
        this.danceCtx.fill();

        this.danceCtx.restore();
    }

    drawDanceCanvas() {
        this.danceCtx.clearRect(0, 0, this.danceCanvas.width, this.danceCanvas.height);
        
        this.danceCtx.fillStyle = '#DEB887';
        this.danceCtx.beginPath();
        this.danceCtx.arc(200, 200, 60, 0, Math.PI * 2);
        this.danceCtx.fill();
        this.danceCtx.strokeStyle = '#8B4513';
        this.danceCtx.lineWidth = 3;
        this.danceCtx.stroke();

        this.danceCtx.fillStyle = '#8B4513';
        this.danceCtx.font = '14px Arial';
        this.danceCtx.textAlign = 'center';
        this.danceCtx.fillText('蜂巢', 200, 205);

        if (this.currentEncoding && this.gamePhase !== 'waiting') {
            const info = this.danceModule.getDialectInfo();
            this.danceCtx.fillStyle = '#666';
            this.danceCtx.font = '10px Arial';
            this.danceCtx.fillText(`蜂种: ${info.name}`, 200, 280);
        }
    }

    drawMapCanvas() {
        this.mapCtx.clearRect(0, 0, this.mapCanvas.width, this.mapCanvas.height);
        
        this.drawGrass();
        this.drawHive();
        this.drawCompass();
        
        if (this.gamePhase === 'guessing') {
            this.drawExpectedDirection();
        }
        
        if (this.guessPosition) {
            this.drawGuessMark();
        }

        if (this.gamePhase === 'result' && this.currentFlower) {
            this.drawActualFlower();
            this.drawResultLine();
            this.drawDeviationAnalysis();
        }
    }

    drawExpectedDirection() {
        if (!this.currentEncoding) return;
        
        const context = {
            sunAzimuth: this.sunAzimuth,
            windDeviation: this.windDeviation
        };
        const decoded = this.danceModule.decode(this.currentEncoding, context);
        const expectedPos = this.danceModule.polarToCartesian(decoded, { x: this.hiveX, y: this.hiveY });
        
        this.mapCtx.setLineDash([5, 5]);
        this.mapCtx.strokeStyle = 'rgba(100, 100, 255, 0.3)';
        this.mapCtx.lineWidth = 2;
        this.mapCtx.beginPath();
        this.mapCtx.moveTo(this.hiveX, this.hiveY);
        this.mapCtx.lineTo(expectedPos.x, expectedPos.y);
        this.mapCtx.stroke();
        this.mapCtx.setLineDash([]);
    }

    drawGrass() {
        for (let i = 0; i < 100; i++) {
            const x = Math.random() * this.mapCanvas.width;
            const y = Math.random() * this.mapCanvas.height;
            const shade = Math.random() * 50;
            this.mapCtx.fillStyle = `rgb(${34 + shade}, ${139 + shade}, ${34 + shade})`;
            this.mapCtx.beginPath();
            this.mapCtx.arc(x, y, 3, 0, Math.PI * 2);
            this.mapCtx.fill();
        }
    }

    drawHive() {
        this.mapCtx.fillStyle = '#DEB887';
        this.mapCtx.beginPath();
        this.mapCtx.arc(this.hiveX, this.hiveY, 40, 0, Math.PI * 2);
        this.mapCtx.fill();
        this.mapCtx.strokeStyle = '#8B4513';
        this.mapCtx.lineWidth = 4;
        this.mapCtx.stroke();

        this.mapCtx.fillStyle = '#8B4513';
        this.mapCtx.font = 'bold 16px Arial';
        this.mapCtx.textAlign = 'center';
        this.mapCtx.fillText('蜂巢', this.hiveX, this.hiveY + 5);
    }

    drawCompass() {
        const compassX = 60;
        const compassY = 60;
        
        this.mapCtx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        this.mapCtx.lineWidth = 2;
        this.mapCtx.beginPath();
        this.mapCtx.arc(compassX, compassY, 35, 0, Math.PI * 2);
        this.mapCtx.stroke();

        const sunAngle = (this.sunAzimuth * Math.PI) / 180;
        const sunX = compassX + Math.cos(sunAngle) * 28;
        const sunY = compassY + Math.sin(sunAngle) * 28;
        
        this.mapCtx.fillStyle = '#FFD700';
        this.mapCtx.beginPath();
        this.mapCtx.arc(sunX, sunY, 8, 0, Math.PI * 2);
        this.mapCtx.fill();
        
        this.mapCtx.beginPath();
        this.mapCtx.moveTo(compassX, compassY);
        this.mapCtx.lineTo(sunX, sunY);
        this.mapCtx.strokeStyle = '#FFA500';
        this.mapCtx.lineWidth = 2;
        this.mapCtx.stroke();

        this.mapCtx.fillStyle = '#000';
        this.mapCtx.font = 'bold 14px Arial';
        this.mapCtx.textAlign = 'center';
        this.mapCtx.fillText('N', compassX, compassY - 40);
        this.mapCtx.fillText('S', compassX, compassY + 45);
        this.mapCtx.fillText('E', compassX + 45, compassY + 5);
        this.mapCtx.fillText('W', compassX - 45, compassY + 5);
    }

    drawGuessMark() {
        const { x, y } = this.guessPosition;
        
        this.mapCtx.strokeStyle = '#3498db';
        this.mapCtx.lineWidth = 3;
        this.mapCtx.beginPath();
        this.mapCtx.arc(x, y, 20, 0, Math.PI * 2);
        this.mapCtx.stroke();
        
        this.mapCtx.beginPath();
        this.mapCtx.moveTo(x - 25, y);
        this.mapCtx.lineTo(x + 25, y);
        this.mapCtx.moveTo(x, y - 25);
        this.mapCtx.lineTo(x, y + 25);
        this.mapCtx.stroke();

        this.mapCtx.fillStyle = '#3498db';
        this.mapCtx.font = 'bold 12px Arial';
        this.mapCtx.textAlign = 'center';
        this.mapCtx.fillText('你的猜测', x, y + 35);
    }

    drawActualFlower() {
        const { x, y, color } = this.currentFlower;

        this.mapCtx.fillStyle = color;
        for (let i = 0; i < 6; i++) {
            const angle = (i / 6) * Math.PI * 2;
            const petalX = x + Math.cos(angle) * 15;
            const petalY = y + Math.sin(angle) * 15;
            this.mapCtx.beginPath();
            this.mapCtx.arc(petalX, petalY, 10, 0, Math.PI * 2);
            this.mapCtx.fill();
        }

        this.mapCtx.fillStyle = '#FFD700';
        this.mapCtx.beginPath();
        this.mapCtx.arc(x, y, 8, 0, Math.PI * 2);
        this.mapCtx.fill();

        this.mapCtx.fillStyle = '#27ae60';
        this.mapCtx.font = 'bold 12px Arial';
        this.mapCtx.textAlign = 'center';
        this.mapCtx.fillText('真实蜜源', x, y + 35);
    }

    drawResultLine() {
    const { x: ax, y: ay } = this.currentFlower;
    const { x: gx, y: gy } = this.guessPosition;
    const hx = this.hiveX;
    const hy = this.hiveY;

    this.drawVectorArrow(hx, hy, ax, ay, '#27ae60', 2.5, '真实蜜源');
    this.drawVectorArrow(hx, hy, gx, gy, '#3498db', 2.5, '猜测位置');

    this.mapCtx.strokeStyle = 'rgba(231, 76, 60, 0.7)';
    this.mapCtx.lineWidth = 3;
    this.mapCtx.setLineDash([8, 4]);
    this.mapCtx.beginPath();
    this.mapCtx.moveTo(ax, ay);
    this.mapCtx.lineTo(gx, gy);
    this.mapCtx.stroke();
    this.mapCtx.setLineDash([]);

    const midX = (ax + gx) / 2;
    const midY = (ay + gy) / 2;
    const distance = Math.sqrt(Math.pow(ax - gx, 2) + Math.pow(ay - gy, 2));
    
    this.mapCtx.fillStyle = 'rgba(231, 76, 60, 0.9)';
    this.mapCtx.font = 'bold 14px Arial';
    this.mapCtx.textAlign = 'center';
    this.mapCtx.fillText(`偏差: ${Math.round(distance)}px`, midX, midY - 15);

    this.drawVectorLegend();
  }

  drawVectorArrow(fromX, fromY, toX, toY, color, lineWidth, label) {
    const headLength = 15;
    const angle = Math.atan2(toY - fromY, toX - fromX);

    this.mapCtx.strokeStyle = color;
    this.mapCtx.lineWidth = lineWidth;
    this.mapCtx.lineCap = 'round';
    this.mapCtx.beginPath();
    this.mapCtx.moveTo(fromX, fromY);
    this.mapCtx.lineTo(toX, toY);
    this.mapCtx.stroke();

    this.mapCtx.fillStyle = color;
    this.mapCtx.beginPath();
    this.mapCtx.moveTo(toX, toY);
    this.mapCtx.lineTo(
      toX - headLength * Math.cos(angle - Math.PI / 6),
      toY - headLength * Math.sin(angle - Math.PI / 6)
    );
    this.mapCtx.lineTo(
      toX - headLength * Math.cos(angle + Math.PI / 6),
      toY - headLength * Math.sin(angle + Math.PI / 6)
    );
    this.mapCtx.closePath();
    this.mapCtx.fill();

    const labelOffset = 20;
    const perpAngle = angle + Math.PI / 2;
    const labelX = (fromX + toX) / 2 + Math.cos(perpAngle) * labelOffset;
    const labelY = (fromY + toY) / 2 + Math.sin(perpAngle) * labelOffset;
    
    this.mapCtx.fillStyle = color;
    this.mapCtx.font = '12px Arial';
    this.mapCtx.textAlign = 'center';
    this.mapCtx.fillText(label, labelX, labelY);
  }

  drawVectorLegend() {
    const legendX = 20;
    const legendY = 500;
    const itemHeight = 25;

    this.mapCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    this.mapCtx.fillRect(legendX - 10, legendY - 15, 120, 85);
    this.mapCtx.strokeStyle = '#ddd';
    this.mapCtx.lineWidth = 1;
    this.mapCtx.strokeRect(legendX - 10, legendY - 15, 120, 85);

    this.mapCtx.font = 'bold 12px Arial';
    this.mapCtx.fillStyle = '#333';
    this.mapCtx.textAlign = 'left';
    this.mapCtx.fillText('矢量图例', legendX, legendY);

    const items = [
      { color: '#27ae60', label: '真实蜜源' },
      { color: '#3498db', label: '猜测位置' },
      { color: '#e74c3c', label: '误差向量' }
    ];

    items.forEach((item, index) => {
      const y = legendY + 20 + index * itemHeight;
      this.mapCtx.fillStyle = item.color;
      this.mapCtx.fillRect(legendX, y - 8, 20, 3);
      this.mapCtx.fillStyle = '#333';
      this.mapCtx.font = '11px Arial';
      this.mapCtx.fillText(item.label, legendX + 28, y);
    });
  }

    drawDeviationAnalysis() {
        const { x: fx, y: fy, angle: trueAngle, distance: trueDistance } = this.currentFlower;
        const { x: gx, y: gy } = this.guessPosition;
        
        const guessPolar = this.danceModule.cartesianToPolar(
            { x: gx, y: gy }, 
            { x: this.hiveX, y: this.hiveY }
        );
        
        const angleDiff = Math.abs(trueAngle - guessPolar.angle);
        const adjustedAngleDiff = Math.min(angleDiff, 360 - angleDiff);
        const distanceDiff = Math.abs(trueDistance - guessPolar.distance);
        
        let directionHint = '';
        if (adjustedAngleDiff > 30) {
            directionHint = '方向偏差很大！注意观察舞蹈角度与太阳位置的关系';
        } else if (adjustedAngleDiff > 15) {
            directionHint = '方向有一定偏差，需要更仔细观察舞蹈角度';
        } else {
            directionHint = '方向判断很准确！';
        }
        
        let distanceHint = '';
        if (Math.abs(distanceDiff) > 100) {
            distanceHint = '距离偏差很大！舞蹈时长越长表示距离越远';
        } else if (Math.abs(distanceDiff) > 50) {
            distanceHint = '距离有一定偏差，注意观察舞蹈持续时间';
        } else {
            distanceHint = '距离判断很准确！';
        }
        
        document.getElementById('angleDeviation').textContent = `${adjustedAngleDiff.toFixed(1)}°`;
        document.getElementById('distanceDeviation').textContent = `${Math.round(distanceDiff)}`;
        document.getElementById('trueAngle').textContent = `${trueAngle}°`;
        document.getElementById('guessAngle').textContent = `${guessPolar.angle.toFixed(1)}°`;
        document.getElementById('trueDistance').textContent = `${trueDistance}`;
        document.getElementById('guessDistance').textContent = `${Math.round(guessPolar.distance)}`;
        document.getElementById('directionHint').textContent = directionHint;
        document.getElementById('distanceHint').textContent = distanceHint;
    }

    handleMapClick(e) {
        if (this.gamePhase !== 'guessing') {
            if (this.gamePhase === 'waiting') {
                alert('请先点击"播放舞蹈"按钮观察工蜂舞蹈！');
            } else if (this.gamePhase === 'dancing') {
                alert('请等待舞蹈播放完毕后再标记位置！');
            }
            return;
        }

        const rect = this.mapCanvas.getBoundingClientRect();
        this.guessPosition = {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };

        this.drawMapCanvas();
        this.submitGuess();
    }

    async submitGuess() {
    const playerName = document.getElementById('playerName').value || '匿名玩家';

    try {
      const guessResponse = await fetch('/api/guess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          flowerId: this.currentFlower.id,
          flowerX: this.currentFlower.x,
          flowerY: this.currentFlower.y,
          guessedX: this.guessPosition.x,
          guessedY: this.guessPosition.y,
          playerName: playerName,
          currentTime: this.currentTime,
          sunAzimuth: this.sunAzimuth,
          windDeviation: this.windDeviation,
          dialect: this.danceModule.getDialectInfo().name
        })
      });

      const guessResult = await guessResponse.json();

      const analysisResponse = await fetch('/api/analysis/deviation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          flowerX: this.currentFlower.x,
          flowerY: this.currentFlower.y,
          guessedX: this.guessPosition.x,
          guessedY: this.guessPosition.y,
          flowerAngle: this.currentFlower.angle,
          flowerDistance: this.currentFlower.distance
        })
      });

      const analysisResult = await analysisResponse.json();
      
      if (guessResult.success && analysisResult.success) {
        this.showResult(guessResult, analysisResult);
        this.loadLeaderboard();
      }
    } catch (error) {
      console.error('提交猜测失败:', error);
    }
  }

  showResult(guessResult, analysisResult) {
    this.gamePhase = 'result';
    this.totalScore += guessResult.record.score;
    
    document.getElementById('totalScore').textContent = `总分: ${this.totalScore}`;
    document.getElementById('actualPos').textContent = 
      `(${guessResult.flower.x}, ${guessResult.flower.y})`;
    document.getElementById('guessedPos').textContent = 
      `(${Math.round(guessResult.record.guessedX)}, ${Math.round(guessResult.record.guessedY)})`;
    document.getElementById('distanceError').textContent = `${guessResult.record.distance} 像素`;
    document.getElementById('roundScore').textContent = guessResult.record.score;

    this.renderDeviationDashboard(analysisResult);
    
    document.getElementById('resultPanel').style.display = 'block';
    document.getElementById('guessStatus').textContent = '当前状态: 查看结果';
    
    this.drawMapCanvas();
  }

  renderDeviationDashboard(analysis) {
    document.getElementById('angleGrade').textContent = analysis.grades.angle;
    document.getElementById('distanceGrade').textContent = analysis.grades.distance;
    document.getElementById('overallGrade').textContent = analysis.grades.overall;
    
    const gradeColors = {
      'A+': '#27ae60',
      'A': '#2ecc71',
      'B': '#f39c12',
      'C': '#e67e22',
      'D': '#e74c3c',
      'F': '#c0392b'
    };
    
    document.getElementById('angleGrade').style.color = gradeColors[analysis.grades.angle] || '#333';
    document.getElementById('distanceGrade').style.color = gradeColors[analysis.grades.distance] || '#333';
    document.getElementById('overallGrade').style.color = gradeColors[analysis.grades.overall] || '#333';

    document.getElementById('trueVecX').textContent = analysis.vectors.trueVector.x;
    document.getElementById('trueVecY').textContent = analysis.vectors.trueVector.y;
    document.getElementById('trueVecMag').textContent = analysis.vectors.trueVector.magnitude;
    document.getElementById('trueVecAngle').textContent = analysis.vectors.trueVector.angle + '°';
    document.getElementById('trueVecDir').textContent = analysis.vectors.trueVector.direction;

    document.getElementById('guessVecX').textContent = analysis.vectors.guessedVector.x;
    document.getElementById('guessVecY').textContent = analysis.vectors.guessedVector.y;
    document.getElementById('guessVecMag').textContent = analysis.vectors.guessedVector.magnitude;
    document.getElementById('guessVecAngle').textContent = analysis.vectors.guessedVector.angle + '°';
    document.getElementById('guessVecDir').textContent = analysis.vectors.guessedVector.direction;

    document.getElementById('errVecX').textContent = analysis.vectors.errorVector.x;
    document.getElementById('errVecY').textContent = analysis.vectors.errorVector.y;
    document.getElementById('errVecMag').textContent = analysis.vectors.errorVector.magnitude;
    document.getElementById('errVecAngleErr').textContent = analysis.vectors.errorVector.angleError + '°';
    document.getElementById('errVecDistErr').textContent = analysis.vectors.errorVector.distanceError;

    this.renderSuggestions(analysis.suggestions);
  }

  renderSuggestions(suggestions) {
    const container = document.getElementById('suggestionsList');
    container.innerHTML = '';

    const severityIcons = {
      high: '🔴',
      medium: '🟡',
      low: '🟢'
    };

    suggestions.forEach(suggestion => {
      const item = document.createElement('div');
      item.className = 'suggestion-item';
      item.innerHTML = `
        <div class="suggestion-header">
          <span class="suggestion-icon">${severityIcons[suggestion.severity]}</span>
          <span class="suggestion-type">${suggestion.type === 'direction' ? '方向建议' : suggestion.type === 'distance' ? '距离建议' : '综合建议'}</span>
        </div>
        <div class="suggestion-message">${suggestion.message}</div>
        <div class="suggestion-tip">💡 ${suggestion.tip}</div>
      `;
      container.appendChild(item);
    });
  }

    async loadLeaderboard() {
        try {
            const response = await fetch('/api/leaderboard');
            const leaderboard = await response.json();
            this.renderLeaderboard(leaderboard);
        } catch (error) {
            console.error('加载排行榜失败:', error);
        }
    }

    renderLeaderboard(leaderboard) {
        const container = document.getElementById('leaderboard');
        
        if (leaderboard.length === 0) {
            container.innerHTML = '<p class="no-data">暂无记录，成为第一个玩家吧！</p>';
            return;
        }

        const rankClasses = ['gold', 'silver', 'bronze'];
        
        container.innerHTML = leaderboard.map((item, index) => `
            <div class="leaderboard-item ${rankClasses[index] || ''}">
                <div class="rank">${index + 1}</div>
                <div class="name">${item.name}</div>
                <div class="score">${item.totalScore} 分</div>
            </div>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new BeeDanceGame();
});

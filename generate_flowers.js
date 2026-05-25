const fs = require('fs');
const path = require('path');

const hiveX = 350;
const hiveY = 300;

const flowers = [
  { id: 1, distance: 200, angle: 45, quality: 'high', color: '#FFD700' },
  { id: 2, distance: 250, angle: 120, quality: 'medium', color: '#FF69B4' },
  { id: 3, distance: 220, angle: 200, quality: 'low', color: '#9370DB' },
  { id: 4, distance: 450, angle: 270, quality: 'high', color: '#FF6347' },
  { id: 5, distance: 180, angle: 30, quality: 'medium', color: '#32CD32' }
];

flowers.forEach(flower => {
  const angleRad = (flower.angle * Math.PI) / 180;
  flower.x = Math.round(hiveX + flower.distance * Math.sin(angleRad));
  flower.y = Math.round(hiveY - flower.distance * Math.cos(angleRad));
  
  console.log(`花丛 ${flower.id}:`);
  console.log(`  角度: ${flower.angle}°`);
  console.log(`  距离: ${flower.distance}`);
  console.log(`  坐标: (${flower.x}, ${flower.y})`);
  
  const actualDistance = Math.sqrt(Math.pow(flower.x - hiveX, 2) + Math.pow(flower.y - hiveY, 2));
  console.log(`  实际距离: ${actualDistance.toFixed(1)}`);
  console.log();
});

fs.writeFileSync(
  path.join(__dirname, 'data', 'flowers.json'),
  JSON.stringify(flowers, null, 2)
);

console.log('花丛数据已保存');

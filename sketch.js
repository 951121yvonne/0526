// ==========================================
// 1. 中央氣象署 API 授權碼與網址
// ==========================================
const CWA_API_KEY = 'CWA-7DA6E00B-7322-4FBF-9772-36102F931A3C'; 
const CWA_API_URL = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/O-A0002-001?Authorization=${CWA_API_KEY}&format=JSON`;

// 2. 大台北地區 (包含人口數預設值)
const TAIPEI_REGION_BASE = [
  { name: "北投區", city: "臺北市", lat: 25.132, lng: 121.498, pop: "24.2萬", rain: 0, stations: [] },
  { name: "士林區", city: "臺北市", lat: 25.101, lng: 121.551, pop: "26.3萬", rain: 0, stations: [] },
  { name: "內湖區", city: "臺北市", lat: 25.075, lng: 121.589, pop: "27.3萬", rain: 0, stations: [] },
  { name: "中山區", city: "臺北市", lat: 25.068, lng: 121.533, pop: "21.2萬", rain: 0, stations: [] },
  { name: "大同區", city: "臺北市", lat: 25.063, lng: 121.513, pop: "11.8萬", rain: 0, stations: [] },
  { name: "松山區", city: "臺北市", lat: 25.059, lng: 121.558, pop: "18.9萬", rain: 0, stations: [] },
  { name: "萬華區", city: "臺北市", lat: 25.035, lng: 121.499, pop: "17.3萬", rain: 0, stations: [] },
  { name: "中正區", city: "臺北市", lat: 25.032, lng: 121.518, pop: "14.8萬", rain: 0, stations: [] },
  { name: "大安區", city: "臺北市", lat: 25.026, lng: 121.543, pop: "28.4萬", rain: 0, stations: [] },
  { name: "信義區", city: "臺北市", lat: 25.033, lng: 121.567, pop: "20.3萬", rain: 0, stations: [] },
  { name: "南港區", city: "臺北市", lat: 25.052, lng: 121.607, pop: "11.3萬", rain: 0, stations: [] },
  { name: "文山區", city: "臺北市", lat: 24.989, lng: 121.554, pop: "25.7萬", rain: 0, stations: [] },
  { name: "板橋區", city: "新北市", lat: 25.011, lng: 121.462, pop: "55.4萬", rain: 0, stations: [] },
  { name: "中和區", city: "新北市", lat: 24.998, lng: 121.494, pop: "40.3萬", rain: 0, stations: [] },
  { name: "永和區", city: "新北市", lat: 25.008, lng: 121.517, pop: "21.2萬", rain: 0, stations: [] },
  { name: "三重區", city: "新北市", lat: 25.062, lng: 121.492, pop: "38.0萬", rain: 0, stations: [] },
  { name: "新莊區", city: "新北市", lat: 25.036, lng: 121.432, pop: "42.3萬", rain: 0, stations: [] },
  { name: "新店區", city: "新北市", lat: 24.967, lng: 121.541, pop: "30.4萬", rain: 0, stations: [] },
  { name: "汐止區", city: "新北市", lat: 25.066, lng: 121.660, pop: "20.9萬", rain: 0, stations: [] },
  { name: "淡水區", city: "新北市", lat: 25.174, lng: 121.440, pop: "19.5萬", rain: 0, stations: [] }
];

let districts = JSON.parse(JSON.stringify(TAIPEI_REGION_BASE));
let raindrops = [];
let currentDistrict = null;
let lastDataTime = "尚未更新";
let cityAverageRain = 0;
let myMap;
let canvas;
const mappa = new Mappa('Leaflet');

// 淺色地圖設定
const options = {
  lat: 25.04,
  lng: 121.51,
  zoom: 11,
  style: "https://cartodb-basemaps-{s}.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png"
};

function setup() {
  canvas = createCanvas(windowWidth, windowHeight);

  // 初始化雨滴
  for (let i = 0; i < 1200; i++) { 
    raindrops.push(new Raindrop());
  }

  // 建立地圖
  myMap = mappa.tileMap(options);
  myMap.overlay(canvas);

  // 抓取真實資料
  fetchCWAData();
  // 每 5 分鐘更新一次
  setInterval(fetchCWAData, 300000); 
}

function fetchCWAData() {
  console.log("正在連線至中央氣象署 API...");
  
  loadJSON(CWA_API_URL, (response) => {
    if (!response || !response.records || !response.records.Station) {
      console.error("API 回傳格式錯誤或無資料");
      return;
    }

    const stations = response.records.Station;
    
    // 更新資料時間
    if (stations.length > 0 && stations[0].ObsTime.DateTime) {
      let dateObj = new Date(stations[0].ObsTime.DateTime);
      lastDataTime = dateObj.toLocaleTimeString('zh-TW', {hour: '2-digit', minute:'2-digit'});
    }

    let grouped = {};
    TAIPEI_REGION_BASE.forEach(d => {
      grouped[d.name] = { ...d, rainTotal: 0, sCount: 0, stations: [] };
    });
    
    let totalRain = 0, validStations = 0;

    stations.forEach(st => {
      let county = st.GeoInfo.CountyName;
      let town = st.GeoInfo.TownName;
      
      if (county !== "臺北市" && county !== "新北市") return;

      let rainValue = parseFloat(st.WeatherElement.Now.Precipitation);
      if (isNaN(rainValue) || rainValue < 0) rainValue = 0;

      totalRain += rainValue;
      validStations++;

      if (grouped[town]) {
        grouped[town].rainTotal += rainValue;
        grouped[town].sCount++;
        grouped[town].stations.push(`${st.StationName}: ${rainValue.toFixed(1)} mm`);
      }
    });

    cityAverageRain = validStations > 0 ? totalRain / validStations : 0;
    
    districts = Object.values(grouped).map(d => {
      d.rain = d.sCount > 0 ? d.rainTotal / d.sCount : 0;
      return d;
    });

    console.log("%c 氣象署資料更新成功", "color: #1EA046; font-weight: bold;");

  }, (err) => {
    console.error("連線失敗，請檢查網路或 API:", err);
  });
}

function draw() {
  clear(); 
  let displayRain = currentDistrict ? currentDistrict.rain : cityAverageRain;

  if (displayRain > 0) {
    let bgAlpha = map(displayRain, 0, 50, 20, 150);
    fill(40, 60, 80, bgAlpha); 
    noStroke();
    rect(0, 0, width, height);
  }

  displayWeatherEffect();
  displayDistricts();
  updateDOMDashboard();
}

class Raindrop {
  constructor() { this.reset(); }
  reset() {
    this.x = random(width);
    this.y = random(-500, -50);
    this.z = random(0, 20);
    this.len = map(this.z, 0, 20, 10, 20);
    this.yspeed = map(this.z, 0, 20, 4, 10);
  }
  fall(rainIntensity) {
    this.y += this.yspeed * (rainIntensity + 0.5);
    if (this.y > height) this.reset();
  }
  show() {
    stroke(180, 200, 255, 180);
    strokeWeight(map(this.z, 0, 20, 1, 2.5));
    line(this.x, this.y, this.x, this.y + this.len);
  }
}

function displayWeatherEffect() {
  if (currentDistrict) {
    if (currentDistrict.rain > 0) {
      let intensity = map(currentDistrict.rain, 0, 100, 0.5, 5);
      let count = constrain(floor(map(currentDistrict.rain, 0, 100, 150, raindrops.length)), 0, raindrops.length - 1);
      for (let i = 0; i < count; i++) {
        if (raindrops[i]) {
          raindrops[i].fall(intensity);
          raindrops[i].show();
        }
      }
    } else {
      drawingContext.shadowBlur = 40;
      drawingContext.shadowColor = 'rgba(255, 150, 0, 0.8)';
      noStroke();
      fill(255, 220, 50, 220);
      ellipse(width - 100, 100, 70, 70);
      drawingContext.shadowBlur = 0; 
    }
  }
}

function displayDistricts() {
  currentDistrict = null;
  
  for (let d of districts) {
    let pos = myMap.latLngToPixel(d.lat, d.lng);
    let dSize = 30; 
    let distance = dist(mouseX, mouseY, pos.x, pos.y);
    let scaleEffect = 1.0;
    
    let rainCol;
    if (d.rain === 0) rainCol = color(46, 204, 113, 200);
    else if (d.rain <= 5) rainCol = color(241, 196, 15, 200);
    else rainCol = color(231, 76, 60, 200);

    if (distance < dSize / 2) {
      currentDistrict = d;
      fill(255);
      scaleEffect = 1.4;
      cursor(HAND);
    } else {
      fill(rainCol);
      scaleEffect = 1.0;
      cursor(ARROW);
    }
    
    drawingContext.shadowBlur = 12;
    drawingContext.shadowColor = rainCol.toString();
    
    stroke(255);
    strokeWeight(1.5);
    ellipse(pos.x, pos.y, dSize * scaleEffect);
    drawingContext.shadowBlur = 0; 
    
    push();
    textAlign(CENTER, CENTER);
    textSize(12);
    textStyle(BOLD);
    noStroke();
    fill(255, 255, 255, 200); 
    text(d.name, pos.x + 1, pos.y + 1); 
    fill(distance < dSize / 2 ? 0 : 30); 
    text(d.name, pos.x, pos.y);
    pop();
  }
}

function getWeatherStatus(rain) {
  if (rain === 0) return "☀️ 晴朗多雲";
  if (rain <= 2) return "🌧️ 零星飄雨";
  if (rain <= 10) return "🌧️ 陣雨";
  if (rain <= 30) return "⛈️ 大雨";
  return "⚠️ 豪雨警報";
}

function updateDOMDashboard() {
  const panel = document.getElementById('ui-panel');
  if (!panel) return;

  let nowStr = new Date().toLocaleString('zh-TW', { hour12: false });
  
  let html = `
    <h2>大台北氣象儀表板</h2>
    <div class="time-info">
      <p>🕒 系統時間: ${nowStr}</p>
      <p>📡 局端更新: ${lastDataTime}</p>
    </div>
  `;

  if (currentDistrict) {
    let weather = getWeatherStatus(currentDistrict.rain);
    html += `
      <h3>📍 ${currentDistrict.city} ${currentDistrict.name}</h3>
      <p class="avg-rain">即時天氣: <span class="highlight">${weather}</span></p>
      <p class="avg-rain">平均雨量: <span class="highlight">${currentDistrict.rain.toFixed(1)} mm</span></p>
      <p class="avg-rain" style="font-size: 14px; font-weight: normal; color: #ddd;">👥 區域人口: 約 ${currentDistrict.pop}</p>
    `;
    
    if (currentDistrict.stations.length > 0) {
      html += `<h4 style="margin-top: 15px; margin-bottom: 5px; font-size: 14px;">氣象署測站資訊:</h4>`;
      html += `<ul class="station-list">`;
      currentDistrict.stations.forEach(s => {
        html += `<li>${s}</li>`;
      });
      html += `</ul>`;
    } else {
      html += `<p style="color:#aaa; font-size:13px; margin-top:10px;">該區目前無測站回傳資料</p>`;
    }
  } else {
    html += `<h3>區域概況 (滑鼠移入地圖查看詳情)</h3><div class="grid-list">`;
    districts.forEach(d => {
      let rainClass = d.rain === 0 ? 'green' : (d.rain <= 5 ? 'yellow' : 'red');
      html += `
        <div class="grid-item ${rainClass}">
          <span>${d.name}</span>
          <span>${d.rain === 0 ? '☀️' : d.rain.toFixed(1)}</span>
        </div>
      `;
    });
    html += `</div>`;
  }

  panel.innerHTML = html;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  if (myMap && myMap.map) {
    myMap.map.invalidateSize();
  }
}
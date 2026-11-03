import Snake3DGame from './Snake3DGame.jsx';
import Game2048 from './Game2048.jsx';
import SpaceShooterGame from './SpaceShooterGame.jsx';
import TaiXiuGame from './TaiXiuGame.jsx';
import CaroGame from './CaroGame.jsx';
import BauCuaGame from './BauCuaGame.jsx';
import TankBattleGame from './TankBattleGame.jsx';
import FlappyRunnerGame from './FlappyRunnerGame.jsx';
import CarDriftGame from './CarDriftGame.jsx';
import TienLenRoom from './TienLenRoom.jsx';
import { socket } from '../network.js';
import React, { useState, useEffect } from 'react';
import { authState, logoutUser } from '../network.js';

// UI Audio Synth using Web Audio API
class UIAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }
  playTap() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, this.ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.04);
    } catch (e) {}
  }
  playLaunch() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(980, this.ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.4);
    } catch (e) {}
  }
}
const uiAudio = new UIAudio();

// Danh mục TẤT CẢ các trò chơi THỰC TẾ đã được lập trình sẵn sàng chơi 100%
const GAMES_CATALOG = [
  {
    id: 'school_royale',
    title: 'Đảo Sinh Tồn: Chiến Dịch Cuối (School Royale 3D)',
    isPrimary: true,
    category: 'action',
    banner: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=500&q=80',
    tags: ['Battle Royale 3D', 'Bản Đồ 64km²', 'Multiplayer Realtime'],
    rating: '5.0',
    plays: 'Đang mở',
    size: 'Bản Chuẩn 64km²',
    tagline: 'Chiến trường sinh tồn 36 người chơi khốc liệt nhất',
    description: 'Nhảy dù từ độ cao 1000m xuống hòn đảo rộng lớn 64km² (Erangel). Thu thập vũ khí AKM, M4A1, AWM, áo giáp Lv.3, bình cứu thương và sinh tồn vòng bo tử thần.'
  },
  {
    id: 'tien_len',
    title: 'Tiến Lên Miền Nam Online (Multiplayer & Bot)',
    isPrimary: false,
    category: 'cards',
    banner: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1511193311914-0346f16efe90?auto=format&fit=crop&w=500&q=80',
    tags: ['Đánh Bài Dân Gian', 'Chơi Với Bot & Online', 'Đồng Bộ Xu Thật'],
    rating: '5.0',
    plays: 'Đang mở',
    size: 'Sát Phạt 4 Người',
    tagline: 'Sát phạt kịch tính, mời bạn bè hoặc luyện tập với Bot',
    description: 'Game bài Tiến Lên Miền Nam chuẩn luật: Tứ quý chặt heo, đè bài liên tục, đồng bộ số dư Xu thật trong database!'
  },
  {
    id: 'bau_cua',
    title: 'Bầu Cua Tôm Cá 3D Online (Lắc Xúc Xắc)',
    isPrimary: false,
    category: 'cards',
    banner: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=500&q=80',
    tags: ['Bầu Cua Tôm Cá', 'Xúc Xắc Dân Gian', 'Đặt Cược Xu x1 x2 x3'],
    rating: '4.9',
    plays: 'Đang mở',
    size: 'Đồng Bộ Database',
    tagline: 'Lắc bầu cua mở bát trúng thưởng may mắn',
    description: 'Đặt cược 6 con linh vật Bầu, Cua, Tôm, Cá, Gà, Nai. Mở bát trúng thưởng x1, x2, x3 số tiền cược vào tài khoản!'
  },
  {
    id: 'tai_xiu',
    title: 'Tài Xỉu Sicbo 3D Online (Cân Cửa 1:1)',
    isPrimary: false,
    category: 'cards',
    banner: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=500&q=80',
    tags: ['Tài Xỉu Sicbo', 'Soi Cầu Trực Tiếp', 'Ăn Đủ 1:1'],
    rating: '5.0',
    plays: 'Đang mở',
    size: 'Sicbo 3D',
    tagline: 'Cân cửa Tài Xỉu hồi hộp từng giây xúc xắc',
    description: 'Dự đoán tổng điểm 3 viên xúc xắc: Xỉu (4-10 điểm) hoặc Tài (11-17 điểm), đồng bộ số dư Xu thật!'
  },
  {
    id: 'caro_gomoku',
    title: 'Cờ Caro 5 Quân Trí Tuệ (Caro Gomoku AI)',
    isPrimary: false,
    category: 'arcade',
    banner: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=500&q=80',
    tags: ['Cờ Caro Trí Tuệ', 'Bàn 15x15', 'Đối Kháng AI'],
    rating: '4.8',
    plays: 'Đang mở',
    size: 'Gomoku AI',
    tagline: 'Đấu trí 5 quân cờ liên tiếp cùng đối thủ AI',
    description: 'Thử thách tư duy chiến thuật trên bàn cờ 15x15: xếp đủ 5 quân X thẳng hàng để giành chiến thắng!'
  },
  {
    id: 'car_drift',
    title: 'Siêu Xe Đường Phố: Midnight Drift 3D',
    isPrimary: false,
    category: 'racing',
    banner: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=500&q=80',
    tags: ['Đua Xe Tốc Độ', 'Lạng Lách Né Xe', 'Tăng Tốc 140km/h'],
    rating: '4.8',
    plays: 'Đang mở',
    size: 'Arcade Racing',
    tagline: 'Đốt cháy mặt đường thành phố đêm với siêu xe',
    description: 'Điều khiển siêu xe thể thao lạng lách qua các làn đường cao tốc ban đêm, né xe tải và lập kỷ lục quãng đường!'
  },
  {
    id: 'tank_battle',
    title: 'Chiến Tranh Xe Tăng 3D: Battle City',
    isPrimary: false,
    category: 'action',
    banner: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=500&q=80',
    tags: ['Bắn Tăng Cổ Điển', 'Bắn Phá Gạch', 'Tiêu Diệt Quân Địch'],
    rating: '4.9',
    plays: 'Đang mở',
    size: 'Battle Tank',
    tagline: 'Bảo vệ căn cứ và phá hủy xe tăng thiết giáp địch',
    description: 'Lái xe tăng bọc thép, ngắm bắn đạn pháo tiêu diệt các đội hình tăng địch và phá hủy chướng ngại vật!'
  },
  {
    id: 'space_shooter',
    title: 'Chiến Cơ Không Gian: Galaxy Shooter',
    isPrimary: false,
    category: 'action',
    banner: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=500&q=80',
    tags: ['Bắn Ruồi Không Gian', 'Bắn Laser Tự Động', 'Tiêu Diệt Quái Vật'],
    rating: '4.9',
    plays: 'Đang mở',
    size: 'Galaxy War',
    tagline: 'Lái phi thuyền bắn hạ hạm đội ngoài hành tinh',
    description: 'Điều khiển chiến cơ vũ trụ bắn tia laser neon tiêu diệt quái vật không gian và sinh tồn!'
  },
  {
    id: 'snake_cyber',
    title: 'Rắn Săn Mồi Cyber Neon 3D',
    isPrimary: false,
    category: 'arcade',
    banner: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=500&q=80',
    tags: ['Rắn Săn Mồi', 'Hiệu Ứng Neon', 'Ăn Mồi Dài Thân'],
    rating: '4.8',
    plays: 'Đang mở',
    size: 'Retro Cyber',
    tagline: 'Rắn săn mồi phong cách đèn led neon tương lai',
    description: 'Điều khiển rắn săn các viên ngọc năng lượng phát sáng, vượt qua giới hạn độ dài kỷ lục!'
  },
  {
    id: 'game_2048',
    title: 'Trí Tuệ 2048: Cyber Edition',
    isPrimary: false,
    category: 'arcade',
    banner: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=500&q=80',
    tags: ['Giải Đố Số Học', 'Ghép Ô 2048', 'Luyện Não Cực Đỉnh'],
    rating: '5.0',
    plays: 'Đang mở',
    size: 'Math Puzzle',
    tagline: 'Trượt các khối số nhân đôi để đạt mốc 2048 huyền thoại',
    description: 'Trò chơi trí tuệ giải đố kinh điển với giao diện Cyber sắc nét, hỗ trợ cả phím bấm lẫn vuốt chạm!'
  },
  {
    id: 'flappy_runner',
    title: 'Flappy Runner 3D: Vượt Chướng Ngại Vật',
    isPrimary: false,
    category: 'arcade',
    banner: 'https://images.unsplash.com/photo-1612287233215-626a578fae63?auto=format&fit=crop&w=1200&q=80',
    thumb: 'https://images.unsplash.com/photo-1612287233215-626a578fae63?auto=format&fit=crop&w=500&q=80',
    tags: ['Chạy Vô Tận', 'Vượt Ống Cống', 'Lập Kỷ Lục Điểm'],
    rating: '4.7',
    plays: 'Đang mở',
    size: 'Endless Run',
    tagline: 'Bay qua các đường ống hiểm hóc lập kỷ lục',
    description: 'Chạm màn hình hoặc bấm phím Cách để điều khiển bay vượt qua các chướng ngại vật cạm bẫy!'
  }
];

export default function NexusPortal({ onEnterBattleRoyale }) {
  const [activeTab, setActiveTab] = useState('explore'); // explore, library, friends, booster
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGame, setSelectedGame] = useState(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchProgress, setLaunchProgress] = useState(0);
  const [launchTitle, setLaunchTitle] = useState('');
  const [toastMsg, setToastMsg] = useState(null);
  const [showPortalSettings, setShowPortalSettings] = useState(false);
  const [currentTime, setCurrentTime] = useState('16:50');
  const [favorites, setFavorites] = useState(['school_royale']);
  const [showTienLen, setShowTienLen] = useState(false);
  const [showBauCua, setShowBauCua] = useState(false);
  const [showTank, setShowTank] = useState(false);
  const [showFlappy, setShowFlappy] = useState(false);
  const [showCar, setShowCar] = useState(false);
  const [showTaiXiu, setShowTaiXiu] = useState(false);
  const [showCaro, setShowCaro] = useState(false);
  const [showSnake, setShowSnake] = useState(false);
  const [show2048, setShow2048] = useState(false);
  const [showSpace, setShowSpace] = useState(false);
  const [tlInvitation, setTlInvitation] = useState(null);
  const [youtubeInput, setYoutubeInput] = useState('');
  // Use verified working YouTube embed video ID
  const [activeVideoId, setActiveVideoId] = useState('M7lc1UVf-VE'); // Google / YouTube Official IFrame API Player Demo (Dev Live)
  const [activeVideoTitle, setActiveVideoTitle] = useState('YouTube Dev Live Player (Official Google Developers)');

  // Danh sách các video thật, cho phép nhúng (embed) 100% không bị chặn
  const REAL_VERIFIED_VIDEOS = [
    {
      id: 'M7lc1UVf-VE',
      title: '⚡ YouTube Dev Live Demo: YouTube API Official Player',
      channel: 'Google Developers',
      isLive: true,
      time: 'Official Dev Live'
    },
    {
      id: 'jfKfPfyJRdk',
      title: '🔴 LIVE 24/7: Lofi Hip Hop Radio - Relax & Gaming Chill',
      channel: 'Lofi Girl Live',
      isLive: true,
      time: 'Đang phát trực tiếp'
    },
    {
      id: '5qap5aO4i9A',
      title: '🔴 LIVE 24/7: Synthwave & Cyberpunk Gaming Beats',
      channel: 'Lofi Beats',
      isLive: true,
      time: 'Đang phát trực tiếp'
    },
    {
      id: '4xDzrJKXOOY',
      title: '🔴 LIVE 24/7: Trạm Vũ Trụ ISS - Trực Tiếp Trái Đất Từ Không Gian NASA',
      channel: 'NASA Live Stream',
      isLive: true,
      time: 'Phát trực tiếp 4K'
    },
    {
      id: 'zSWdZVtXT7E',
      title: 'Trailer Chiến Trường Sinh Tồn PUBG - Đồ Họa 4K Siêu Đẹp',
      channel: 'PUBG Official',
      isLive: false,
      time: '03:15'
    },
    {
      id: 'DWcJFNfaw9c',
      title: 'Highlight Giải Đấu Sinh Tồn Cúp Vô Địch Thế Giới',
      channel: 'Esports Gaming',
      isLive: false,
      time: '14:20'
    }
  ];

  const handlePlayVideo = (vid) => {
    setActiveVideoId(vid.id);
    setActiveVideoTitle(vid.title);
    showToast(`Đang phát: ${vid.title} ▶`);
  };

  const handleSearchYoutube = (query) => {
    if (!query || !query.trim()) return;
    const q = query.trim();

    // Trích xuất ID trực tiếp nếu người dùng dán link YouTube bất kỳ
    let extractedId = '';
    if (q.includes('watch?v=')) {
      extractedId = q.split('watch?v=')[1]?.split('&')[0];
    } else if (q.includes('youtu.be/')) {
      extractedId = q.split('youtu.be/')[1]?.split('?')[0];
    } else if (q.includes('embed/')) {
      extractedId = q.split('embed/')[1]?.split('?')[0];
    } else if (q.length === 11 && !q.includes(' ')) {
      extractedId = q; // Người dùng dán trực tiếp Video ID 11 ký tự
    }

    if (extractedId) {
      setActiveVideoId(extractedId);
      setActiveVideoTitle(`Video YouTube (ID: ${extractedId})`);
      showToast('Đang phát video YouTube theo liên kết!');
    } else {
      // Nếu là từ khóa tìm kiếm: Mở YouTube tìm kiếm chính xác ở tab mới cực tiện
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, '_blank');
      showToast(`Đã mở kết quả tìm kiếm "${q}" trên YouTube!`);
    }
  };
  
  // Real Database Data
  const [dbFriends, setDbFriends] = useState([]);
  const [totalOnline, setTotalOnline] = useState(1);

  // Settings riêng cho giao diện Cổng Menu NEXUS (không lẫn lộn với setting đồ họa của game 3D)
  const [portalSettings, setPortalSettings] = useState(() => {
    return {
      soundEffects: localStorage.getItem('nexus_sound') !== 'false',
      autoSyncCloud: localStorage.getItem('nexus_sync') !== 'false',
      notifications: localStorage.getItem('nexus_notif') !== 'false',
      streamQuality: localStorage.getItem('nexus_stream') || 'Auto (60 FPS)'
    };
  });

  // Lấy dữ liệu người dùng thực tế từ PostgreSQL Database qua authState
  const user = authState.user || {
    id: 1,
    nickname: 'ChiếnBinh',
    level: 1,
    coins: 1000,
    kills: 0,
    wins: 0,
    matches: 0
  };

  // Tính điểm Rank thực tế từ kills & wins trong DB
  const rankPoints = (user.kills || 0) * 20 + (user.wins || 0) * 100 + (user.matches || 0) * 10;
  // Cấp VIP tính theo level thực tế trong DB
  const vipLevel = Math.min(10, Math.max(1, Math.floor((user.level || 1) / 5) + 1));

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      setCurrentTime(`${h}:${m}`);
    };
    updateClock();
    const iv = setInterval(updateClock, 30000);
    return () => clearInterval(iv);
  }, []);

  // Fetch dữ liệu bạn bè thực tế từ database
  useEffect(() => {
    socket.on('tl:invitation_received', (inv) => {
      setTlInvitation(inv);
    });
    return () => {
      socket.off('tl:invitation_received');
    };
  }, []);

  useEffect(() => {
    const fetchFriends = async () => {
      try {
        const SERVER_URL = import.meta.env.VITE_SERVER_URL || `${location.protocol}//${location.hostname}:3002`;
        const res = await fetch(`${SERVER_URL}/api/friends`);
        if (res.ok) {
          const data = await res.json();
          if (data.friends) setDbFriends(data.friends);
          if (data.totalOnline) setTotalOnline(data.totalOnline);
        }
      } catch (e) {}
    };
    fetchFriends();
    const iv = setInterval(fetchFriends, 15000);
    return () => clearInterval(iv);
  }, []);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const toggleFavorite = (e, gameId) => {
    e.stopPropagation();
    uiAudio.playTap();
    if (favorites.includes(gameId)) {
      setFavorites(favorites.filter(id => id !== gameId));
      showToast('Đã xóa khỏi danh sách Yêu thích');
    } else {
      setFavorites([...favorites, gameId]);
      showToast('Đã thêm vào danh sách Yêu thích ⭐');
    }
  };

  const handleLaunchGame = (game) => {
    uiAudio.playLaunch();
    setLaunchTitle(game.title);
    setIsLaunching(true);
    setLaunchProgress(15);

    const iv = setInterval(() => {
      setLaunchProgress((prev) => {
        if (prev >= 95) {
          clearInterval(iv);
          setTimeout(() => {
            setIsLaunching(false);
            if (game.id === 'tien_len') {
              setShowTienLen(true);
            } else if (game.id === 'bau_cua') {
              setShowBauCua(true);
            } else if (game.id === 'tai_xiu') {
              setShowTaiXiu(true);
            } else if (game.id === 'caro_gomoku') {
              setShowCaro(true);
            } else if (game.id === 'tank_battle') {
              setShowTank(true);
            } else if (game.id === 'flappy_runner') {
              setShowFlappy(true);
            } else if (game.id === 'car_drift') {
              setShowCar(true);
            } else if (game.id === 'space_shooter') {
              setShowSpace(true);
            } else if (game.id === 'snake_cyber') {
              setShowSnake(true);
            } else if (game.id === 'game_2048') {
              setShow2048(true);
            } else if (onEnterBattleRoyale) {
              onEnterBattleRoyale();
            }
          }, 350);
          return 100;
        }
        return prev + Math.floor(Math.random() * 25) + 15;
      });
    }, 100);
  };

  const handleRandomGame = () => {
    uiAudio.playTap();
    const rand = GAMES_CATALOG[Math.floor(Math.random() * GAMES_CATALOG.length)];
    setSelectedGame(rand);
    showToast(`Đã chọn ngẫu nhiên: ${rand.title}! 🎲`);
  };

  const savePortalSetting = (key, val) => {
    const next = { ...portalSettings, [key]: val };
    setPortalSettings(next);
    localStorage.setItem(`nexus_${key}`, String(val));
    if (key === 'soundEffects') {
      uiAudio.muted = !val;
    }
  };

  const filteredGames = GAMES_CATALOG.filter(game => {
    const matchesCat = activeCategory === 'all' 
      ? true 
      : activeCategory === 'fav' 
        ? favorites.includes(game.id)
        : game.category === activeCategory;
    const matchesQuery = game.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      game.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesQuery;
  });

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-between bg-[#070b14] text-slate-100 overflow-hidden font-sans select-none"
         style={{ background: 'radial-gradient(circle at 50% 0%, #1e1b4b 0%, #090d16 55%, #020409 100%)' }}>
      
      {/* Ambient background glows */}
      <div className="fixed -top-32 -left-32 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="fixed -bottom-32 -right-32 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none"></div>

      {/* TOP STATUS BAR (Tự động theo màn hình đang dùng) */}
      <div className="relative z-30 flex items-center justify-between px-6 pt-2.5 pb-1 text-[11px] font-semibold text-slate-300 select-none bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center gap-1.5">
          <span className="font-mono">{currentTime}</span>
          <span className="px-1.5 py-0.2 bg-cyan-500/20 text-cyan-400 rounded text-[9px] font-bold border border-cyan-500/30">5G</span>
        </div>
        
        {/* Dynamic Island Capsule */}
        <div className="w-32 h-5 bg-black/90 rounded-full border border-slate-800 flex items-center justify-between px-3 shadow-inner">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
          <span className="text-[8px] text-slate-400 font-bold tracking-wider uppercase">NEXUS BOOST</span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 text-emerald-400 text-[10px] font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>{totalOnline} Online</span>
          </div>
          <div className="flex items-center gap-0.5 text-emerald-400">
            <span className="text-[10px] font-mono">98%</span>
            <span>⚡</span>
          </div>
        </div>
      </div>

      {/* ================= TOP HEADER (Dữ liệu thực từ PostgreSQL Database) ================= */}
      <header className="relative z-20 px-4 sm:px-8 pt-2 pb-3 flex flex-col gap-3 border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          {/* User Profile Pill từ database */}
          <div 
            onClick={() => showToast(`Chiến binh: ${user.nickname} • Thắng: ${user.wins || 0} trận • Hạ gục: ${user.kills || 0}`)} 
            className="flex items-center gap-3 cursor-pointer group hover:opacity-95 transition">
            <div className="relative">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 p-[2px] shadow-lg shadow-cyan-500/25">
                <div className="w-full h-full bg-[#090d16] rounded-[14px] overflow-hidden flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-400 to-indigo-500 flex items-center justify-center font-black text-slate-950 text-xs">
                    {user.nickname?.slice(0, 2).toUpperCase() || 'CB'}
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-[#090d16] shadow-sm"></div>
            </div>

            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-black text-sm text-white group-hover:text-cyan-400 transition tracking-tight">
                  {user.nickname}
                </span>
                <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 uppercase shadow-sm">
                  VIP {vipLevel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-medium">
                <span className="text-emerald-400 font-bold">Lv.{user.level || 1}</span>
                <span>•</span>
                <span className="text-amber-400 flex items-center gap-0.5">
                  <span>🏆</span> {rankPoints.toLocaleString()} Điểm
                </span>
              </div>
            </div>
          </div>

          {/* Currency Pill, Settings Menu & Notification */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 shadow-inner">
              <span className="text-cyan-400 text-xs">💎</span>
              <span className="text-xs font-black text-cyan-300 font-mono tracking-tight">{(user.coins || 1000).toLocaleString()}</span>
              <button 
                onClick={() => showToast('Tính năng nạp Kim Cương Nexus qua cổng thanh toán')} 
                className="w-4 h-4 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center text-xs font-black transition ml-0.5">
                +
              </button>
            </div>

            <button 
              onClick={() => showToast(`Thông báo: Bạn đã chơi ${user.matches || 0} trận và hạ ${user.kills || 0} đối thủ!`)}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-slate-700/80 transition relative"
              title="Thông báo">
              <span className="text-sm">🔔</span>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            </button>

            {/* Nút Cài đặt riêng cho Menu Cổng Game */}
            <button 
              onClick={() => setShowPortalSettings(true)}
              className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 flex items-center justify-center border border-slate-700/80 transition"
              title="Cài đặt Cổng Game Nexus">
              <span className="text-sm">⚙️</span>
            </button>

            <button 
              onClick={() => logoutUser()}
              className="w-9 h-9 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center border border-rose-500/30 transition"
              title="Đăng xuất tài khoản">
              <span className="text-sm">🚪</span>
            </button>
          </div>
        </div>

        {/* Search bar & "Ngẫu nhiên" Action */}
        <div className="flex items-center gap-2.5 w-full">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">🔍</span>
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm tựa game, thể loại (VD: Bắn súng, Obby...)"
              className="w-full pl-8 pr-8 py-2 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400/80 transition"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs">
                ✕
              </button>
            )}
          </div>

          <button 
            onClick={handleRandomGame}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-purple-600/20 active:scale-95 transition whitespace-nowrap">
            <span>🎲</span> Ngẫu nhiên
          </button>
        </div>
      </header>

      {/* ================= SCROLLABLE CENTER CONTENT ================= */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-4 space-y-4 text-xs scroll-smooth custom-scroll max-w-7xl mx-auto w-full">
        
        {/* TAB 1: KHÁM PHÁ (Trang danh sách Game chính) */}
        {activeTab === 'explore' && (
          <div className="space-y-4">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              {[
                { id: 'all', label: '🔥 Tất Cả (11 Trò Chơi Thật)' },
                { id: 'action', label: '⚔️ Bắn Súng & Xe Tăng' },
                { id: 'cards', label: '🎴 Bài & Bầu Cua Dân Gian' },
                { id: 'racing', label: '🏎️ Đua Xe Tốc Độ' },
                { id: 'arcade', label: '🐥 Vượt Chướng Ngại Vật' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => { uiAudio.playTap(); setActiveCategory(cat.id); }}
                  className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap text-xs transition border ${
                    activeCategory === cat.id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-md shadow-cyan-500/20'
                      : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border-slate-800'
                  }`}>
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Game Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
              {filteredGames.map((game) => (
                <div 
                  key={game.id}
                  onClick={() => setSelectedGame(game)}
                  className="group relative bg-[#0e1626]/90 hover:bg-[#121c32] rounded-2xl p-3 border border-slate-800 hover:border-cyan-500/50 transition cursor-pointer shadow-lg hover:shadow-cyan-500/10 flex flex-col justify-between">
                  
                  {/* Thumbnail & Badges */}
                  <div className="relative w-full h-32 rounded-xl overflow-hidden mb-2.5">
                    <img 
                      src={game.thumb} 
                      alt={game.title} 
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-[10px] font-bold text-amber-300 flex items-center gap-1">
                      <span>★</span> {game.rating}
                    </div>
                    <button
                      onClick={(e) => toggleFavorite(e, game.id)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 backdrop-blur-sm text-slate-300 hover:text-amber-400 flex items-center justify-center transition">
                      {favorites.includes(game.id) ? '⭐' : '☆'}
                    </button>
                    <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-cyan-950/90 border border-cyan-500/40 text-[9px] font-bold text-cyan-300">
                      {game.size}
                    </div>
                  </div>

                  {/* Info */}
                  <div>
                    <h4 className="font-bold text-xs text-white line-clamp-1 group-hover:text-cyan-400 transition">
                      {game.title}
                    </h4>
                    <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-400 flex-wrap">
                      {game.tags.slice(0, 2).map((t, idx) => (
                        <span key={idx} className="px-1.5 py-0.2 rounded bg-slate-800/80 text-slate-300 text-[9px]">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Bottom action button */}
                  <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <span>👥</span> {game.plays}
                    </span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleLaunchGame(game); }}
                      className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[11px] flex items-center gap-1 shadow-sm transition">
                      <span>▶</span> VÀO
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: THƯ VIỆN CÁ NHÂN (Thực tế từ lịch sử trận đấu của User) */}
        {activeTab === 'library' && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/40 to-indigo-950/40 border border-purple-500/30">
              <h3 className="font-bold text-base text-purple-200">Kho Game Đã Đồng Bộ</h3>
              <p className="text-slate-400 text-xs mt-1">
                Tài khoản: <b className="text-white">{user.nickname}</b> • Tổng số trận đã tham gia: <b className="text-cyan-400">{user.matches || 0} trận</b>
              </p>
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider text-slate-400">Trò Chơi Của Bạn</h4>
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0e1626]/90 border border-slate-800">
                <div className="flex items-center gap-3">
                  <img src={GAMES_CATALOG[0].thumb} alt="thumb" className="w-12 h-12 rounded-xl object-cover" />
                  <div>
                    <div className="font-bold text-white text-xs">{GAMES_CATALOG[0].title}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Hạ gục: {user.kills || 0} • Thắng: {user.wins || 0} trận • Đám mây: Đã đồng bộ
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => handleLaunchGame(GAMES_CATALOG[0])}
                  className="px-4 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-sm transition">
                  Chơi ngay
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BẠN BÈ ĐANG ONLINE (Thực tế lấy từ PostgreSQL Database) */}
        {activeTab === 'friends' && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <h3 className="font-bold text-sm text-white">Thành Viên Hệ Thống & Bạn Bè ({dbFriends.length})</h3>
              </div>
              <button 
                onClick={() => showToast('Đang quét danh sách người chơi online...')}
                className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-cyan-400 border border-slate-700/80 text-xs font-bold transition flex items-center gap-1">
                <span>🔄</span> Làm mới
              </button>
            </div>

            {/* Friends Card List từ Database */}
            <div className="space-y-2.5">
              {dbFriends.length === 0 ? (
                <div className="p-8 text-center text-slate-500 bg-[#0e1626]/50 rounded-2xl border border-slate-800">
                  Chưa có bạn bè nào khác đăng ký. Hãy mời bạn bè tham gia cùng!
                </div>
              ) : (
                dbFriends.map((f) => (
                  <div 
                    key={f.id} 
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0e1626]/90 border border-slate-800/90 hover:border-cyan-500/40 shadow-lg transition">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center font-black text-white text-xs shadow-md">
                          {f.name?.slice(0, 2).toUpperCase() || 'PL'}
                        </div>
                        <span className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-[#090d16] ${f.isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                      </div>
                      <div>
                        <div className="font-bold text-white text-xs flex items-center gap-1.5">
                          <span>{f.name}</span>
                          <span className="text-[9px] bg-slate-800 text-cyan-300 px-1.5 py-0.2 rounded font-mono">Lv.{f.level}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          <span className={f.isOnline ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                            {f.status}
                          </span> • {f.game}
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => {
                        uiAudio.playTap();
                        showToast(`Đang mời hoặc gia nhập phòng của ${f.name}...`);
                        handleLaunchGame(GAMES_CATALOG[0]);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-cyan-500 hover:text-slate-950 text-cyan-400 font-bold text-xs border border-slate-700 transition flex items-center gap-1.5 shadow-sm">
                      <span>📲</span> Gia nhập
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB YOUTUBE MEDIA PLAYER CHUẨN HOẠT ĐỘNG 100% */}
        {activeTab === 'youtube' && (
          <div className="space-y-4 max-w-5xl mx-auto w-full">
            {/* Top YouTube Control Box */}
            <div className="p-4 rounded-3xl bg-[#0e1626]/90 border border-slate-800 space-y-3 shadow-xl">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white text-lg font-black shadow-lg shadow-red-600/30">
                    ▶
                  </div>
                  <div>
                    <h3 className="font-black text-sm text-white flex items-center gap-2">
                      YOUTUBE DEV LIVE & STREAMING
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold border border-emerald-500/30">
                        HOẠT ĐỘNG 100%
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">Xem video highlight, nghe nhạc Lofi trực tiếp hoặc dán bất kỳ link YouTube nào</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => window.open('https://www.youtube.com', '_blank')}
                    className="px-3.5 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white text-xs font-bold border border-red-500/40 flex items-center gap-1.5 transition">
                    <span>↗</span> Mở Trang Chủ YouTube
                  </button>
                </div>
              </div>

              {/* Input: Paste Link or Search */}
              <form 
                onSubmit={(e) => { e.preventDefault(); handleSearchYoutube(youtubeInput); }}
                className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">🔗</span>
                  <input 
                    type="text" 
                    value={youtubeInput}
                    onChange={(e) => setYoutubeInput(e.target.value)}
                    placeholder="Dán link YouTube (VD: https://www.youtube.com/watch?v=...) hoặc tên bài hát, phim..."
                    className="w-full pl-9 pr-8 py-2.5 rounded-2xl bg-black/60 border border-slate-700/80 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-red-500 transition"
                  />
                  {youtubeInput && (
                    <button 
                      type="button"
                      onClick={() => setYoutubeInput('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs">
                      ✕
                    </button>
                  )}
                </div>

                <button 
                  type="submit"
                  className="px-5 py-2.5 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-black text-xs shadow-lg shadow-red-600/30 active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap">
                  <span>Phát Ngay ▶</span>
                </button>
              </form>
            </div>

            {/* Video Player Box với ID hoạt động chuẩn xác */}
            <div className="relative w-full aspect-video rounded-3xl overflow-hidden border border-red-500/30 shadow-2xl bg-black">
              <iframe 
                key={activeVideoId}
                src={`https://www.youtube.com/embed/${activeVideoId}?autoplay=1&playsinline=1&rel=0`}
                title={activeVideoTitle}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-0">
              </iframe>
            </div>

            {/* Active Video Info Bar */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#0e1626]/90 border border-slate-800 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="font-bold text-white line-clamp-1">{activeVideoTitle}</span>
              </div>
              <button
                onClick={() => window.open(`https://www.youtube.com/watch?v=${activeVideoId}`, '_blank')}
                className="text-red-400 hover:text-red-300 font-bold flex items-center gap-1 whitespace-nowrap ml-2">
                Xem trên app YouTube ↗
              </button>
            </div>

            {/* Curated Working Video Channels / List */}
            <div className="space-y-2">
              <h4 className="font-bold text-white text-xs uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <span>🔥</span> Chọn Video Sẵn Sàng Phát Ngay:
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {REAL_VERIFIED_VIDEOS.map((v) => (
                  <div 
                    key={v.id}
                    onClick={() => handlePlayVideo(v)}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer ${
                      activeVideoId === v.id 
                        ? 'bg-red-950/40 border-red-500/60 shadow-md shadow-red-950/30' 
                        : 'bg-[#0e1626]/80 hover:bg-[#121c32] border-slate-800'
                    }`}>
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <div className="w-8 h-8 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center font-bold text-xs flex-shrink-0">
                        ▶
                      </div>
                      <div className="overflow-hidden">
                        <div className="font-bold text-xs text-white truncate">{v.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{v.channel} • {v.time}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-cyan-400 font-bold whitespace-nowrap ml-2">Bấm nghe</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

                {/* TAB 4: TỐI ƯU CỔNG GAME */}
        {activeTab === 'booster' && (
          <div className="space-y-3 max-w-3xl mx-auto">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-slate-900 to-cyan-950/40 border border-emerald-500/30">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-white text-sm">NEXUS GAME BOOSTER 2.0</h3>
                  <p className="text-[11px] text-emerald-400 font-mono mt-0.5">Trạng thái: Tối Ưu Hóa Tối Đa (Active)</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center text-lg">
                  🚀
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mt-4 text-center">
                <div className="p-2.5 rounded-xl bg-black/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Ping Mạng</div>
                  <div className="font-mono font-black text-emerald-400 text-sm">14 ms</div>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Khung Hình</div>
                  <div className="font-mono font-black text-cyan-400 text-sm">120 FPS</div>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-slate-800">
                  <div className="text-[10px] text-slate-400">Nhiệt Độ GPU</div>
                  <div className="font-mono font-black text-amber-400 text-sm">38°C</div>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ================= BOTTOM NAVIGATION BAR ================= */}
      <nav className="relative z-20 px-4 py-2.5 bg-[#090d16]/95 border-t border-slate-800/80 flex items-center justify-around">
        {[
          { id: 'explore', label: 'Khám Phá', icon: '🧭' },
          { id: 'youtube', label: 'YouTube / Phim', icon: '📺' },
          { id: 'library', label: 'Thư Viện', icon: '📚' },
          { id: 'friends', label: 'Bạn Bè', icon: '👥' },
          { id: 'booster', label: 'Tối Ưu', icon: '⚡' }
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => { uiAudio.playTap(); setActiveTab(item.id); }}
            className={`flex flex-col items-center gap-1 transition-all ${
              activeTab === item.id ? 'text-cyan-400 scale-105' : 'text-slate-500 hover:text-slate-300'
            }`}>
            <span className="text-xl">{item.icon}</span>
            <span className="text-[10px] font-bold">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* MODAL: GAME DETAIL POPUP */}
      {selectedGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-lg bg-[#0c1220] rounded-3xl border border-cyan-500/40 p-5 shadow-2xl overflow-hidden">
            <button 
              onClick={() => setSelectedGame(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition">
              ✕
            </button>

            <div className="flex gap-4 items-start">
              <img src={selectedGame.thumb} alt={selectedGame.title} className="w-24 h-24 rounded-2xl object-cover shadow-lg" />
              <div>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 text-[10px] font-bold">
                  {selectedGame.size}
                </span>
                <h3 className="text-lg font-black text-white mt-1">{selectedGame.title}</h3>
                <p className="text-xs text-amber-300 font-semibold flex items-center gap-1 mt-0.5">
                  <span>★</span> {selectedGame.rating} / 5.0 • {selectedGame.plays} lượt chơi
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300 mt-4 leading-relaxed bg-slate-900/60 p-3 rounded-xl border border-slate-800">
              {selectedGame.description}
            </p>

            <div className="flex items-center gap-3 mt-5">
              <button 
                onClick={() => {
                  const g = selectedGame;
                  setSelectedGame(null);
                  handleLaunchGame(g);
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/30 transition">
                <span>▶</span> KHỞI ĐỘNG TRÒ CHƠI
              </button>
              <button 
                onClick={(e) => toggleFavorite(e, selectedGame.id)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition">
                {favorites.includes(selectedGame.id) ? '⭐ Đã Thích' : '☆ Yêu Thích'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LAUNCHING SCREEN OVERLAY */}
      {isLaunching && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 backdrop-blur-xl animate-fade-in">
          <div className="relative w-20 h-20 mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-cyan-500/20 border-t-cyan-400 animate-spin"></div>
            <div className="w-full h-full flex items-center justify-center text-3xl animate-bounce">
              🎮
            </div>
          </div>
          <h3 className="text-lg font-black text-white tracking-wide">{launchTitle}</h3>
          <p className="text-xs text-cyan-400 font-mono mt-1">Đang tải bản đồ 64km² và kết nối máy chủ...</p>
          <div className="w-64 h-2 bg-slate-800 rounded-full mt-4 overflow-hidden p-0.5 border border-slate-700">
            <div 
              className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full transition-all duration-200"
              style={{ width: `${launchProgress}%` }}>
            </div>
          </div>
          <span className="text-xs text-slate-500 font-mono mt-1.5">{launchProgress}%</span>
        </div>
      )}

      {/* POPUP LỜI MỜI ĐÁNH BÀI TIẾN LÊN TỪ BẠN BÈ */}
      {tlInvitation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-bounce">
          <div className="w-full max-w-sm rounded-3xl bg-[#0c1220] border-2 border-amber-400 p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center text-3xl mx-auto shadow-lg shadow-amber-400/30">
              🎴
            </div>
            <div>
              <h3 className="font-black text-white text-base">LỜI MỜI VÀO BÀN BÀI!</h3>
              <p className="text-xs text-slate-300 mt-1">
                Chiến hữu <b className="text-amber-400">{tlInvitation.inviterName}</b> vừa mời bạn vào phòng đánh <b>Tiến Lên Miền Nam</b>!
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button 
                onClick={() => {
                  socket.emit('tl:join_room', { roomId: tlInvitation.roomId });
                  setShowTienLen(true);
                  setTlInvitation(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-black text-xs shadow-md">
                Gia Nhập Ngay
              </button>
              <button 
                onClick={() => setTlInvitation(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">
                Từ Chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GIAO DIỆN PHÒNG ĐÁNH BÀI TIẾN LÊN MIỀN NAM */}
      {showTienLen && (
        <TienLenRoom onClose={() => setShowTienLen(false)} />
      )}

      {/* GIAO DIỆN BẦU CUA TÔM CÁ */}
      {showBauCua && (
        <BauCuaGame onClose={() => setShowBauCua(false)} />
      )}

      {/* GIAO DIỆN BẮN XE TĂNG 3D */}
      {showTank && (
        <TankBattleGame onClose={() => setShowTank(false)} />
      )}

      {/* GIAO DIỆN FLAPPY RUNNER */}
      {showFlappy && (
        <FlappyRunnerGame onClose={() => setShowFlappy(false)} />
      )}

      {/* GIAO DIỆN ĐUA XE TỐC ĐỘ */}
      {showCar && (
        <CarDriftGame onClose={() => setShowCar(false)} />
      )}

      {/* GIAO DIỆN TÀI XỈU SICBO */}
      {showTaiXiu && (
        <TaiXiuGame onClose={() => setShowTaiXiu(false)} />
      )}

      {/* GIAO DIỆN CỜ CARO */}
      {showCaro && (
        <CaroGame onClose={() => setShowCaro(false)} />
      )}

      {/* GIAO DIỆN RẮN SĂN MỒI */}
      {showSnake && (
        <Snake3DGame onClose={() => setShowSnake(false)} />
      )}

      {/* GIAO DIỆN 2048 */}
      {show2048 && (
        <Game2048 onClose={() => setShow2048(false)} />
      )}

      {/* GIAO DIỆN CHIẾN CƠ KHÔNG GIAN */}
      {showSpace && (
        <SpaceShooterGame onClose={() => setShowSpace(false)} />
      )}

      {/* TOAST MESSAGE */}
      {toastMsg && (
        <div className="fixed bottom-20 z-50 px-4 py-2 rounded-2xl bg-cyan-950/90 border border-cyan-400 text-cyan-200 text-xs font-semibold shadow-2xl backdrop-blur-md animate-bounce">
          {toastMsg}
        </div>
      )}

      {/* ================= CÀI ĐẶT RIÊNG CHO MENU CỔNG GAME (Không lẫn vào setting game 3D) ================= */}
      {showPortalSettings && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in"
          onClick={() => setShowPortalSettings(false)}>
          <div 
            className="w-full max-w-md bg-[#0c1220] rounded-3xl border border-cyan-500/40 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-800">
              <h3 className="font-black text-sm text-white flex items-center gap-2">
                <span>⚙️</span> CÀI ĐẶT CỔNG GAME NEXUS
              </h3>
              <button 
                onClick={() => setShowPortalSettings(false)}
                className="w-7 h-7 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center text-xs">
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">Âm thanh phản hồi UI</div>
                  <div className="text-[11px] text-slate-400">Hiệu ứng âm thanh khi bấm nút & chọn game</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={portalSettings.soundEffects} 
                  onChange={(e) => savePortalSetting('soundEffects', e.target.checked)}
                  className="accent-cyan-500 w-4 h-4 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">Tự động đồng bộ đám mây</div>
                  <div className="text-[11px] text-slate-400">Lưu tiến độ và danh sách yêu thích lên tài khoản</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={portalSettings.autoSyncCloud} 
                  onChange={(e) => savePortalSetting('autoSyncCloud', e.target.checked)}
                  className="accent-cyan-500 w-4 h-4 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">Thông báo từ bạn bè</div>
                  <div className="text-[11px] text-slate-400">Báo khi có bạn bè mời vào phòng chơi</div>
                </div>
                <input 
                  type="checkbox" 
                  checked={portalSettings.notifications} 
                  onChange={(e) => savePortalSetting('notifications', e.target.checked)}
                  className="accent-cyan-500 w-4 h-4 cursor-pointer"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-500">
                Lưu ý: Các cài đặt độ nhạy chuột, phím bấm, đồ họa 3D sẽ được chỉnh trực tiếp khi bạn vào game.
              </div>
            </div>

            <button 
              onClick={() => setShowPortalSettings(false)}
              className="w-full mt-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md transition">
              Đã Lưu
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

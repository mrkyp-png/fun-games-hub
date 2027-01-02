/* V2307 C 사용자: 설정함의 게임설명서·개인정보·라이센스 글. 제목을 누르면 펼쳐지는 카드. 단추를 눌렀을 때의 동작은 game.js.
   ★ 개인정보 글은 실제 동작과 같아야 함 — 광고·결제·로그인·온라인 순위·통계를 붙이거나 저장 방식을 바꾸면 이 글과 시행일도 같이 고칠 것.
   ★ 소리·글꼴·자료를 새로 넣으면 audio/CREDITS.txt 와 아래 라이센스 카드에 같이 적을 것. */
(function (root) {
  'use strict';
  const I18N = () => root.FGH.I18N, MG = root.MoleGame;
  const DATE = ['2026년 12월 31일', 'December 31, 2026'];

  /* 카드: { icon, h:[한,영], p:[[한,영]…](줄마다 점), more: 규칙·효과 묶음(game-guide.js 의 글), open, foot } */
  const HELP = [
    { icon: '🎡', h: ['광장', 'Plaza'], open: true, p: [
      ['두더지를 움직여 놀이공원을 돌아다녀요. 게임기나 건물 앞에서 큰 버튼을 누르면 들어가요.', 'Walk your mole around the park. At a game or building, press the big button to enter.'],
      ['두더지팡, 리듬팡, 팡팡팡, 네온 스네이크 네 가지 게임이 있어요.', 'There are four games: Mole Pang, Rhythm Pang, Pang Pang Pang and Neon Snake.'],
      ['발바닥 버튼을 공중에서 계속 누르면 날 수 있어요. 바다에 빠지면 하트 1개를 잃고 처음 자리로 돌아와요.', 'Keep pressing the paw button in the air to fly. Falling into the sea costs 1 heart and takes you back to the start.'],
      ['날다가 구름 위에 내려앉으면 바닷속 동물이 내려다보여요. 버튼을 누르면 다시 날아올라요.', 'Land on a cloud to look down at the sea animals. Press the button to take off again.'],
      ['바닷속 동물 등에도 내려앉을 수 있어요. 헤엄치는 대로 함께 실려 가고 등 위를 걸을 수 있지만, 등 밖으로 나가면 바다에 빠져요.', 'You can also land on the back of a sea animal. It carries you as it swims, and you can walk on it, but you fall into the sea if you step off.'],
      ['서쪽 섬 화산 동굴에는 네온 스네이크, 남쪽 섬에는 리듬팡, 북쪽 섬에는 팡팡팡, 동쪽 섬에는 첨성대가 있어요.', 'Neon Snake is in the volcano cave on the west island, Rhythm Pang on the south, Pang Pang Pang on the north and the observatory on the east.'],
      ['디스코팡팡에서 오래 버티면 가끔 하트를 얻어요.', 'Hold on long enough on the disco ride and you may win a heart.']] },
    { icon: '🌱', h: ['두더지 키우기', 'Growing your mole'], p: [
      ['매일 처음 접속하면 100, 게임 한 판마다 30, 그날 처음 하는 게임은 50 경험치를 더 받아요. 레벨 100까지 자라요.', 'Get 100 experience for your first visit each day, 30 per game and 50 more for each game you play first that day. Moles grow up to level 100.'],
      ['레벨 50에 팡팡 캐논, 75에 골드 묠니르, 100에 돌주먹을 메일함으로 드려요.', 'Reach level 50 for the Pang Pang Cannon, 75 for Gold Mjolnir and 100 for Stone Fist, sent to your mailbox.']] },
    { icon: '🐋', h: ['국기 모으기', 'Collecting flags'], p: [
      ['게임을 깨면 캡슐에서 세계 여러 나라의 국기가 나와요. 두더지팡과 보스전, 팡팡팡, 네온 스네이크, 리듬팡에서 모두 받을 수 있어요.', 'Clear a game and a capsule gives you a flag from around the world. You can get them in Mole Pang and its boss stages, Pang Pang Pang, Neon Snake and Rhythm Pang.'],
      ['라운드나 곡을 처음 깨면 캡슐이 꼭 나오고, 다시 깨면 30% 확률로 나와요. 세 번 연속 안 나오면 그다음에는 꼭 나와요. 난이도가 다르면 따로 쳐요.', 'The first clear of a round or song always gives a capsule. After that the chance is 30%, and after three misses in a row the next one is certain. Each difficulty counts separately.'],
      ['캡슐 열 개 중 하나는 금색이에요. 국기가 하나 더 들어 있거나 300코인을 드려요.', 'One capsule in ten is gold: it holds one more flag or 300 coins.'],
      ['같은 국기는 다시 나오지 않아요. 모두 195개예요.', 'You never get the same flag twice. There are 195 in all.'],
      ['리듬팡은 F 등급이면 캡슐이 나오지 않아요.', 'In Rhythm Pang, rank F gives no capsule.'],
      ['모은 국기는 바닷속 고래, 가오리, 거북, 돌고래의 등에 붙어요. 광장에서 하늘로 높이 날수록 잘 보여요.', 'Your flags appear on the backs of the whale, manta ray, turtle and dolphin in the sea. Fly higher over the plaza to see them better.'],
      ['한 마리를 다 채우면 메일함으로 무기를 드려요. 고래는 돌주먹, 가오리는 골드 묠니르, 거북은 팡팡 캐논, 돌고래는 세 가지 모두예요.', 'Fill one animal to receive a weapon by mail: Stone Fist for the whale, Gold Mjolnir for the manta ray, the Pang Pang Cannon for the turtle, and all three for the dolphin.']] },
    { icon: '🔨', h: ['두더지팡', 'Mole Pang'], p: [
      ['두더지가 나온 자리와 같은 자리의 버튼을 눌러요. 8라운드이고 한 라운드는 60초예요.', 'Press the button in the same spot as the mole. There are 8 rounds of 60 seconds.'],
      ['콜라, 도둑, 방귀, 게임 두더지를 치면 돼요. 빨갛게 변한 두더지는 한 번 더 쳐야 잡혀요.', 'Hit the cola, thief, farting and gaming moles. If a mole turns red, hit it again to catch it.'],
      ['60초 동안 칠 두더지를 아마추어 97%, 노말 95%, 프로 90% 이상 잡으면 다음 라운드가 열려요. 라운드 숫자만큼 두더지가 줄줄이 나와요.', 'Catch enough targets in 60 seconds to unlock the next round: 97% in Amateur, 95% in Normal, 90% in Pro. As many moles pop up in a row as the round number.'],
      ['색깔 두더지와 폭탄 두더지는 치면 안 돼요. 하트가 1개, 강력 폭탄은 2개 줄고 콤보가 끊겨요. 노말·프로의 6라운드만 반대로 색깔 두더지를 쳐요.', 'Never hit colored moles or bomb moles: you lose 1 heart (2 for a strong bomb) and your combo. Only round 6 in Normal and Pro is reversed: hit the colored ones.'],
      ['아마추어·노말·프로 세 단계예요. 노말·프로의 뿅망치와 프로의 팡팡 캐논은 테두리 알림이 없어요.', 'There are three levels: Amateur, Normal and Pro. The Mallet (Normal, Pro) and the Cannon (Pro) show no outlines.'],
      ['연속으로 잡으면 콤보가 쌓여 점수가 커져요. 100콤보마다 하트를 얻고(프로는 2개) 20초 피버타임이 열려요.', 'Catch moles in a row to build a combo and score more. Every 100 combo gives a heart (2 in Pro) and starts a 20-second Fever Time.'],
      ['피버타임에는 아래 두더지를 잡아 위에 있는 피버 보스를 공격해요. 쓰러뜨리면 피버 점수가 두 배, 놓치면 얻은 점수만 받아요. 빨리 잡을수록 다음 보스가 더 강해져요.', 'In Fever Time, hit the moles below to attack the Fever Boss. Beat it to double your fever score; if it gets away you keep what you earned. The faster you are, the stronger the next boss.'],
      ['마지막 10초에는 점수가 2배예요. 황금 두더지는 점수가 5배이고 코인도 주며, 아주 드물게 아이템이 나와요.', 'Points are doubled in the last 10 seconds. Golden moles give 5 times the points, coins and, very rarely, an item.'],
      ['2라운드를 깨면 369팡, 4라운드를 깨면 248팡 보너스 게임이 열려요. 1부터 30까지 세면서 두더지를 치고, 이름에 있는 숫자가 들어간 수에는 "PANG!"을 눌러요. 248팡의 22처럼 두 번 들어가면 두 번 눌러요.', 'Clear round 2 or 4 to open a bonus game: 369 Pang, then 248 Pang. Count from 1 to 30: hit the mole, but press PANG! on numbers that contain a digit from its name. If a number has two of them, press twice.'],
      ['6라운드를 깨면 무궁화 게임이 열려요. 위에 있는 술래 두더지가 뒤돌아 있을 때만 두더지를 치고, 돌아보면 손을 멈춰요. 60초 안에 30마리를 잡으면 성공이고, 더 잡을수록 코인이 늘어요. 들키면 거기서 끝나요.', 'Clear round 6 to open the Red Light Game. Hit moles only while the mole at the top looks away, and freeze when it turns around. Catch 30 in 60 seconds to win, and more moles mean more coins. If you are caught, it ends.'],
      ['보너스 게임은 틀려도 하트가 줄지 않아요. 맞힌 만큼 코인을 받고, 30까지 다 채우면 국기 캡슐이 나와요.', 'Bonus games never cost hearts. You earn coins for every hit, and reaching 30 gives a flag capsule.']] },
    { icon: '👑', h: ['보스전', 'Boss stage'], p: [
      ['8라운드를 깨면 보스에게 도전할 수 있어요. 60초 안에 정해진 미션 수를 채우면 이겨요.', 'Clear round 8 to challenge the boss. Finish the set number of missions in 60 seconds to win.'],
      ['위에 나온 제시어와 같은 두더지를 왼쪽부터 순서대로 잡아요. 틀리면 처음부터 다시 해요.', 'Catch the moles that match the clues, left to right. A mistake starts the clues over.'],
      ['보스전에서는 아무것도 들지 않은 일반 두더지도 치면 안 돼요.', 'In the boss stage, also leave alone the plain moles that hold nothing.']] },
    { icon: '🎵', h: ['리듬팡', 'Rhythm Pang'], more: [['비치', 'Beach', 'beach'], ['네온', 'Neon', 'neon']], p: [
      ['A 등급 이상을 받으면 다음 곡이 열려요.', 'Get rank A or higher to unlock the next song.'],
      ['하루 첫 판은 무료이고, 그다음부터 티켓 1장을 써요.', 'The first play each day is free. After that, each play uses one ticket.']] },
    { icon: '💣', h: ['팡팡팡', 'Pang Pang Pang'], more: [['', '', 'cannon']], p: [
      ['바닥 구멍에 빠지면 대포가 잠시 갇히니 피하세요.', 'Avoid the holes in the floor. The cannon gets stuck in them for a moment.'],
      ['라운드 끝에는 보스가 나와요.', 'A boss appears at the end of each round.']] },
    { icon: '🐍', h: ['네온 스네이크', 'Neon Snake'], more: [['', '', 'snake']], p: [] },
    { icon: '🔭', h: ['첨성대', 'Observatory'], p: [
      ['밤에만 열려요. 힌트에 맞는 별자리를 하늘에서 찾아 이름을 누르세요.', 'Open only at night. Find the constellation that matches the clue and tap its name.'],
      ['퀴즈는 하루 2문제예요. 틀리면 하트가 1개 줄고, 맞히면 별자리 카드와 선물을 받아요.', 'There are 2 quiz questions a day. A wrong answer costs 1 heart; a right one gives a constellation card and gifts.'],
      ['카드 88장을 모두 모으면 팡팡 캐논을 메일함으로 드려요.', 'Collect all 88 cards to receive a Pang Pang Cannon in your mailbox.']] },
    { icon: '❤️', h: ['하트 · 티켓 · 코인', 'Hearts, tickets, coins'], p: [
      ['하트는 모든 게임이 함께 써요. 4시간마다 1개씩, 5개까지 저절로 채워져요. 선물이나 상점으로는 더 많이 가질 수 있어요.', 'All games share your hearts. One refills every 4 hours, up to 5. Gifts and the shop can take you above that.'],
      ['티켓은 리듬팡에 써요. 8시간마다 1장씩 채워져요.', 'Tickets are for Rhythm Pang. One refills every 8 hours.'],
      ['코인은 게임을 하면 모이고, 상점과 강화에 써요.', 'Earn coins by playing and spend them in the shop or on enhancing.'],
      ['메일함으로 매일 밤 12시에 하트 3개, 밤 9시에 티켓 1장이 와요. 3일 안에 받으세요.', 'Your mailbox gets 3 hearts at midnight and 1 ticket at 9 p.m. every day. Claim them within 3 days.'],
      ['출석 보상과 퀘스트도 매일 확인해 보세요.', 'Check daily rewards and quests every day, too.']] },
    { icon: '⚡', h: ['스킬', 'Skills'], p: [
      ['실드는 폭탄 실수를 한 번 막아 줘요.', 'Shield blocks one bomb mistake.'],
      ['타겟팅은 대상을 한 번 자동으로 공격해요.', 'Targeting attacks one target by itself.'],
      ['AI는 10초 동안 저절로 공격해요. 네온 스네이크에서는 20초 동안 움직여 줘요.', 'AI attacks by itself for 10 seconds. In Neon Snake it steers for 20 seconds.'],
      ['두더지팡에서 뿅망치를 쓸 때는 스킬을 쓸 수 없어요.', 'Skills cannot be used with the Mallet in Mole Pang.']] },
    { icon: '✨', h: ['무기 · 코스튬 · 강화', 'Weapons, costumes, enhancing'], effects: true, p: [
      ['팡팡 캐논은 연사, 골드 묠니르는 지진, 돌주먹은 5초 무적이 확률로 발동해요.', 'By chance, the Cannon fires a burst, Gold Mjolnir causes a quake and Stone Fist makes you invincible for 5 seconds.'],
      ['돌주먹이 무적일 때는 폭탄 두더지까지 모두 칠 수 있어요.', 'While Stone Fist is invincible, you can hit everything, even bomb moles.'],
      ['코스튬은 지금 입은 옷의 효과만 나와요.', 'Only the costume you are wearing takes effect.'],
      ['강화는 한 번에 10,000코인과 재료가 들어요. 5단계까지 있고 성공 확률은 단계마다 50·45·40·35·30%예요.', 'Each enhancement costs 10,000 coins and a material. There are 5 levels with success rates of 50, 45, 40, 35 and 30%.']] },
    { icon: '💾', h: ['기록과 저장', 'Saving'], p: [
      ['점수, 코인, 아이템은 지금 쓰는 기기에만 저장돼요. 다른 기기로 옮겨지지 않아요.', 'Scores, coins and items are saved only on this device. They do not move to another device.'],
      ['앱을 지우거나 브라우저 데이터를 지우면 기록이 사라지고 되돌릴 수 없어요.', 'Deleting the app or clearing browser data erases your progress for good.']] }
  ];

  const PRIVACY = [
    { icon: '🛡️', h: ['한눈에 보기', 'At a glance'], open: true, p: [
      ['회원 가입이 없어요. 이름, 전화번호, 위치를 묻지 않아요.', 'There is no sign-up. We never ask for your name, phone number or location.'],
      ['게임 기록과 사진은 이 기기 안에만 저장돼요. 우리에게 보내지 않아요.', 'Game progress and photos stay on this device. They are never sent to us.'],
      ['광고 회사나 통계 회사에 정보를 넘기지 않아요.', 'We share nothing with advertising or analytics companies.']] },
    { icon: '💾', h: ['기기에 저장하는 것', 'Stored on your device'], p: [
      ['점수, 라운드, 코인, 하트, 티켓, 아이템, 레벨', 'Scores, rounds, coins, hearts, tickets, items and level'],
      ['소리, 진동, 언어 같은 설정', 'Settings such as sound, vibration and language'],
      ['직접 정한 별명과 프로필 사진(정했을 때만)', 'A nickname and profile picture, only if you set them'],
      ['출석, 퀘스트, 메일함, 별자리 카드, 모은 국기 기록', 'Daily visits, quests, mailbox, constellation cards and collected flags'],
      ['오류가 났을 때 원인을 찾기 위한 짧은 기록', 'Short notes that help find the cause of an error'],
      ['빨리 열리도록 미리 받아 둔 그림과 소리', 'Pictures and sounds kept so the game opens faster']] },
    { icon: '🖼️', h: ['프로필 사진', 'Profile picture'], p: [
      ['스코어 화면에서 프로필 사진을 직접 고를 때만 그 사진 한 장을 열어요. 다른 사진은 보지 않아요.', 'We open a photo only when you choose one as your profile picture on the score screen. We never look at your other photos.'],
      ['얼굴 자리를 찾아 자르는 일은 기기 안에서 해요. 인터넷에 올리지 않아요.', 'Finding and cropping the face happens on your device. Nothing is uploaded.'],
      ['고른 원본은 저장하지 않고, 잘라 낸 그림만 기기에 남아요.', 'The original is not kept. Only the cropped picture stays on the device.'],
      ['카메라, 마이크, 위치, 연락처는 쓰지 않아요.', 'We do not use the camera, microphone, location or contacts.']] },
    { icon: '🌐', h: ['인터넷 연결', 'Internet connection'], p: [
      ['게임 파일과 공지는 깃허브(GitHub Pages), 일부 글꼴은 구글(Google Fonts)에서 받아요.', 'Game files and notices come from GitHub Pages and some fonts from Google Fonts.'],
      ['이때 두 회사의 서버에 인터넷 주소(IP)와 브라우저 종류 같은 접속 기록이 남을 수 있어요. 다루는 방법은 각 회사의 방침을 따라요.', 'Their servers may log connection details such as your IP address and browser type, handled under each company’s own policy.']] },
    { icon: '💳', h: ['광고와 결제', 'Ads and payments'], p: [
      ['지금은 실제 광고가 없어요. 광고 보기 버튼을 누르면 연습용 화면만 나와요.', 'There are currently no real ads. The watch-ad buttons only show a placeholder.'],
      ['현금 결제도 없어요. 카드 번호 같은 결제 정보를 받지 않아요.', 'There are no real-money payments either. We collect no payment details such as card numbers.'],
      ['앞으로 넣게 되면 먼저 이 글을 고쳐서 알려 드릴게요.', 'If we add them, we will update this page first.']] },
    { icon: '✉️', h: ['문의', 'Contact'], p: [
      ['문의하기에 내용과 답변받을 이메일을 쓰면 휴대폰의 메일 앱이 열려요. 메일 앱에서 직접 보내야 우리에게 와요.', 'When you fill in Contact, your mail app opens. Nothing reaches us until you send it there.'],
      ['문제를 찾기 쉽게 게임 버전과 휴대폰·브라우저 종류가 메일에 함께 적혀요. 보내기 전에 메일에서 보고 지울 수 있어요.', 'To help us find problems, the game version and your device and browser type are added to the mail. You can see and delete them before sending.'],
      ['받은 이메일 주소와 내용은 답변하는 데에만 써요. 게임 안에는 저장하지 않아요.', 'We use your email address and message only to reply. The game does not store them.'],
      ['문의 메일은 답변한 날부터 1년 동안 보관하고 지워요. 그 전에 지워 달라고 하시면 바로 지워요.', 'We keep contact mail for one year after replying, then delete it. We delete it sooner if you ask.']] },
    { icon: '🧒', h: ['어린이', 'Children'], p: [
      ['어린이의 개인정보를 일부러 모으지 않아요.', 'We do not knowingly collect personal information from children.'],
      ['만 14세 미만이라면 문의 메일은 보호자와 함께 보내 주세요.', 'If you are under 14, please send contact mail together with a parent or guardian.']] },
    { icon: '👤', h: ['운영자와 안전 관리', 'Operator and safety'], p: [
      ['운영자와 개인정보 담당: MOLE PANG', 'Operator and privacy contact: MOLE PANG'],
      ['개인정보에 대한 질문이나 내용 확인, 수정, 삭제 요청은 설정의 문의하기로 보내 주세요.', 'For privacy questions, or to see, correct or delete your information, use Contact in Settings.'],
      ['문의 메일은 답변하는 운영자만 봐요.', 'Only the operator who replies reads contact mail.'],
      ['이 글이 바뀌면 게임의 이 화면에 새 내용과 시행일을 적어요.', 'If this policy changes, we will show the new text and effective date on this page.']] },
    { icon: '🗑️', h: ['지우는 방법', 'How to delete'], p: [
      ['설정의 데이터 초기화를 누르면 기록, 사진, 설정이 모두 지워져요. 되돌릴 수 없어요.', 'Reset data in Settings erases all progress, photos and settings. This cannot be undone.'],
      ['미리 받아 둔 그림과 소리까지 지우려면 앱을 삭제하거나 브라우저의 사이트 데이터를 지워 주세요.', 'To also remove the stored pictures and sounds, delete the app or clear the site data in your browser.'],
      ['문의 메일을 지우고 싶으면 문의하기로 알려 주세요.', 'To have your contact mail deleted, tell us through Contact.']], foot: ['시행일: ' + DATE[0], 'Effective: ' + DATE[1]] }
  ];

  const LICENSE = [
    { icon: '🎼', h: ['음악', 'Music'], p: [
      ['달빛축제(Moonlight Festival) — Music by NAVIG Sound Team', 'Moonlight Festival — Music by NAVIG Sound Team'],
      ['두더지팡(Pixabay): Catch My Cartoon (Old Version) — AberrantRealities, Cartoon - Cartoon Music — Tatamusic, Cartoon Funland — CocosMusic', 'Mole Pang (Pixabay): Catch My Cartoon (Old Version) — AberrantRealities, Cartoon - Cartoon Music — Tatamusic, Cartoon Funland — CocosMusic'],
      ['광장(Pixabay): Summer — sub_clair, Puzzle & Casual Game Music — sounovamusic, Bouncy Plant Parade — ncone', 'Plaza (Pixabay): Summer — sub_clair, Puzzle & Casual Game Music — sounovamusic, Bouncy Plant Parade — ncone'],
      ['팡팡팡(Pixabay): Battle Drums — atlasaudio, Intense · Epic Music — nastelbom, The Glorious Stride — jean-paul-v, Victory — sonican, Victory March — CSCProd', 'Pang Pang Pang (Pixabay): Battle Drums — atlasaudio, Intense · Epic Music — nastelbom, The Glorious Stride — jean-paul-v, Victory — sonican, Victory March — CSCProd'],
      ['리듬팡 곡, 피버타임, 네온 스네이크 일부 곡은 Suno로 직접 만들었어요.', 'Rhythm Pang songs, Fever Time and some Neon Snake music were made by us with Suno.']] },
    { icon: '🔊', h: ['효과음과 목소리', 'Sounds and voices'], p: [
      ['Round One to Ten Deep Voice by dersuperanton — freesound.org', 'Round One to Ten Deep Voice by dersuperanton — freesound.org'],
      ['효과음 라보(効果音ラボ) — soundeffect-lab.info', 'Sound Effect Lab (効果音ラボ) — soundeffect-lab.info'],
      ['Pixabay: crow sfx — kave_msri, ow sound · ough — freesound_community, Sound Effect by David Dumais', 'Pixabay: crow sfx — kave_msri, ow sound · ough — freesound_community, Sound Effect by David Dumais'],
      ['Pixabay: Are you ready — Sandritschka123, Are you ready — freesound_community', 'Pixabay: Are you ready — Sandritschka123, Are you ready — freesound_community'],
      ['뿅망치 소리: 뽕~~ 효과음 — ALL SOUND EFFECT(유튜브 @allsoundeffect)', 'Mallet sound: Pong Sound Effects — ALL SOUND EFFECT (YouTube @allsoundeffect)'],
      ['거위 놀람과 날갯짓, Fight!, 대포 폭발음 — Pixabay', 'Goose surprise and wings, Fight!, cannon explosions — Pixabay'],
      ['Melodic race countdown — Mixkit (Mixkit License)', 'Melodic race countdown — Mixkit (Mixkit License)'],
      ['Sci-fi Sounds — Kenney (CC0)', 'Sci-fi Sounds — Kenney (CC0)'],
      ['미사일 소리: 미 육군 공개 영상(퍼블릭 도메인)', 'Missile sound: U.S. Army footage (public domain)'],
      ['팡팡팡 구호: Kokoro-82M 음성 합성(Apache License 2.0)', 'Pang Pang Pang calls: Kokoro-82M speech synthesis (Apache License 2.0)'],
      ['기타 효과음: 무료로 공개된 소리를 사용했어요.', 'Other sounds: we used freely shared sound effects.']] },
    { icon: '🔤', h: ['글꼴', 'Fonts'], p: [
      ['Jua, Dongle, Lilita One, Mochiy Pop One — SIL Open Font License 1.1', 'Jua, Dongle, Lilita One, Mochiy Pop One — SIL Open Font License 1.1'],
      ['카페24 써라운드 — 카페24', 'Cafe24 Ssurround — Cafe24']] },
    { icon: '🧩', h: ['그림과 프로그램', 'Art and software'], p: [
      ['그림과 3D 모델은 직접 만들거나 생성 도구(OpenAI, Google, Tripo)의 도움을 받아 만들었어요.', 'Art and 3D models were made by us, some with the help of generation tools (OpenAI, Google, Tripo).'],
      ['얼굴 찾기: MediaPipe Face Mesh — Google (Apache License 2.0)', 'Face detection: MediaPipe Face Mesh — Google (Apache License 2.0)'],
      ['첨성대 별자리 자료: d3-celestial — Copyright (c) 2015, Olaf Frohn (BSD 3-Clause)', 'Observatory sky data: d3-celestial — Copyright (c) 2015, Olaf Frohn (BSD 3-Clause)'],
      ['국기 그림: flag-icons — Copyright (c) 2013 Panayiotis Lipiridis (MIT)', 'Flag images: flag-icons — Copyright (c) 2013 Panayiotis Lipiridis (MIT)']], files: [['assets/home3d/observatory-sky.LICENSE.txt', '별자리 자료 허락 글 전문 보기', 'Read the sky data license'], ['vendor/face_mesh/LICENSE.txt', '얼굴 찾기 프로그램 허락 글 전문 보기', 'Read the face detection license'], ['vendor/flag-icons/LICENSE.txt', '국기 그림 허락 글 전문 보기', 'Read the flag images license']] }
  ];

  function cards(list) {
    const k = I18N().lang === 'ko' ? 0 : 1, box = document.createDocumentFragment();
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    list.forEach((c) => {
      const d = el('details', 'info-card'); d.open = !!c.open;
      const s = el('summary'); s.append(el('i', '', c.icon), el('b', '', c.h[k])); d.appendChild(s);
      const list = (lines, title) => { if (title) d.appendChild(el('h4', '', title)); if (!lines.length) return; const ul = el('ul'); lines.forEach((x) => ul.appendChild(el('li', '', x))); d.appendChild(ul); };
      list(c.p.map((line) => line[k]));
      (c.more || []).forEach((m) => list(MG.GameGuide.gameRules(m[2]), m[k]));
      if (c.effects) { // 무기·코스튬 효과(강화가 반영된 지금 값)
        const names = { hammer: ['뿅망치', 'Mallet'], cannon: ['팡팡 캐논', 'Pang Pang Cannon'], goldhammer: ['골드 묠니르', 'Gold Mjolnir'], alipunch: ['돌주먹', 'Stone Fist'] }, line = (x) => x[0] + ' : ' + x[1];
        MG.GameGuide.weaponIds.forEach((id) => { const g = MG.GameGuide.gameLines('weapon', id); if (g.length) list(g.map(line), names[id][k]); });
        MG.CostumeTeams.teams().forEach((x) => list(MG.GameGuide.gameLines('costume', x.id).map(line), k ? x.nameEn : x.nameKo));
      }
      (c.files || []).forEach((file) => { // 허락 글 전문을 함께 보여야 하는 자료
        const f = el('details', 'info-license'); f.append(el('summary', '', file[1 + k])); const pre = el('pre'); f.appendChild(pre);
        f.addEventListener('toggle', () => { if (f.open && !pre.textContent) fetch(file[0]).then((r) => r.text()).then((x) => { pre.textContent = x; }).catch(() => { pre.textContent = k ? 'Could not load.' : '불러오지 못했어요.'; }); }); d.appendChild(f);
      });
      if (c.foot) d.appendChild(el('p', 'info-foot', c.foot[k]));
      box.appendChild(d);
    });
    return box;
  }
  function render() {
    const k = I18N().lang === 'ko', help = document.querySelector('#help-screen .info-body'), priv = document.querySelector('#privacy-screen .info-body'); if (!help || !priv) return;
    const tut = document.createElement('button'); tut.type = 'button'; tut.id = 'open-tutorial'; tut.className = 'mole-guide-confirm'; tut.textContent = k ? '튜토리얼 다시 하기' : 'Replay the tutorial';
    help.replaceChildren(tut, cards(HELP));
    const h = (t) => { const e = document.createElement('h3'); e.textContent = t; return e; };
    priv.replaceChildren(h(k ? '개인정보 처리방침' : 'Privacy policy'), cards(PRIVACY), h(k ? '라이센스 · 도움 주신 분들' : 'Licenses and credits'), cards(LICENSE));
  }
  render(); I18N().onChange(render);
  MG.InfoPages = { render };
})(window);

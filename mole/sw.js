// 두더지 게임 서비스워커.
// fetch 전략 = 네트워크 우선: 온라인이면 항상 네트워크에서 최신본을 받고, 캐시는 오프라인
// 폴백 전용으로만 갱신한다. (예전엔 stale-while-revalidate라 배포해도 "다음 실행"에야
// 반영돼 사용자 체감 대기가 길었음 — 온라인=항상 최신, 오프라인=마지막 캐시로 변경.)
// SHELL 목록 자체가 바뀔 때만 CACHE 를 올린다.
// V1524 G: mailbox layout, floating claim-all, inventory loading and shop preview fixes.
// V1525 C: shop day/night and score backgrounds use brightness instead of opacity.
// V1526 C: settings screen redesign (ivory frame, shop cards, unified buttons, new plank, 2x icons), mailbox frame back to ivory.
// V1527 C: settings popups use the shop confirm dialog, reset text, workshop gold hammer game-style chop with 3D tilt.
// V1528 C: cannon faces each hole, barrel pitch aligns its center line to the target, straight recoil, no return to rest.
// V1529 C: daily screen redesign (no moles, workshop/pill buttons, shop icons, seamless 2x marquee border, quest gift box).
// V1530 C: cannon render fix (comment had swallowed return paint), no 3D redraw on recoil, aim solutions prewarmed.
// V1531 C: shop/workshop entry screens, mole tap only on home, X buttons on help/contact/privacy, darker home/score backgrounds.
// V1532 C: score profile photo/ID edit opens as a popup over the score screen.
// V1533 C: cannon side view max rotation, yaw-only aim, recoil only, shell/flame/smoke start 0.3cm toward hole; home background restored.
// V1534 C: cannon fires in sequence (no clone ghosts), fewer forced layouts (fx size cache, asset scan, shake, button press).
// V1535 C: restore hit shake and button bounce (two-frame class restart, per-class rAF).
// V1536 C: no costume glow on in-game moles, no 2D fallback while inventory 3D loads.
// V1537 C: round map tip greeting removed, rear/route 20% see-through + brightness with pan-linked light/shadow, cosmic layers off.
// V1538 C: round map 15% see-through, drag parallax (frame 1.2x, rear 0.8x), pan limited to image overhang (no black edge).
// V1539 C: round map scenery not see-through, stronger pan brightness (65-100%) and edge shadows on all three maps, top glow removed.
// V1540 C: home 리듬팡·두더지팡 new girl/boy mole characters (pop out of box), GO 30% smaller and right; round map pan effects removed, scenery brightness fixed 85%.
// V1541 C: new in-game mole (rise 6 + hit faces 5, no peek frames, multi-hit stays in place), bomb mole uses new rise1, hammer aim for new mole.
// V1542 C: no glow/shadow filter on moles const CACHE = 'mole-game-v1541-C'; animals, mole sprite natural aspect + crisper edges, killed mole holds hit face 0.15s.
// V1543 C: mole sprites sharpened (unsharp mask r1.8 200%).
// V1544 C: bomb mole perf — no fuse sparks, no glow; green outline + pulse, strong bomb red; blast death no per-frame blur.
// V1545 C: Normal round map new front art + frame (crystal cave, rope ladders), new hole coords; PANG word 3% lower.
// V1546 C: Normal map frame back to 100%, crystal glow pulse + twinkle on 14 crystals.
// V1547 C: round map frames 120% brighter (amateur/normal frame, pro side walls), normal top-dark depth shade.
// V1548 C: Normal frame 144% bright, 105% size, time-bomb animals use new bomb style, rabbit 92% + body-centered, hippo centered.
// V1549 C: emerge clods per season (spring leaf+light dirt, summer sand, autumn orange leaves, winter snowballs).
// V1550 C: Amateur round map new bright 3D cartoon art (hazed rear 30%, new route, new wall frame pushed to edges), full-screen map, tap shows/hides mode buttons (top) + wallet/start (bottom), hippo lower.
// V1551 C: Amateur rear back to original brightness, mode buttons aligned with X row, round art regenerated in high resolution (Codex).
// V1552 C: Amateur rear back to hazed 30% (V1550), round art shown at original brightness (no 85% filter).
// V1553 C: Normal round map new bright 3D cartoon art (same layout, 8% lower), new edge frame, old depth shade + crystal glow off; amateur round 7 tip below.
// V1554 C: Pro round map new bright 3D cartoon art (mirrored layout + stairs to round 1), edge frame, lava flow re-aligned (8 streaks, new mask); mode buttons centered on X with X's formula.
// V1555 C: Pro lava flow zones start at each streak's top rim (8 streaks re-measured), new mask.
// V1556 C: Quest screen bright day bg (CSS sky + drifting clouds + front art), 1-4 random butterflies/dragonflies, ach button = workshop yellow button + new arrows.
// V1557 C: Quest ach button brown + original size (panel height restored), max 2 bugs, bugs fly head-first, dragonfly wing flap.
// V1558 C: Daily bright arcade bg (sky + drifting clouds + front art) + slow sunlight sweep/tint; shop = bright market street bg (always day, no dim).
// V1559 C: Shop card panel color per tab (heart/weapon sky, coin/skill mint, ticket/costume pink).
// V1560 C: Round map rear brightness: normal 170%, pro 130% (incl. rear fluid).
// V1561 C: Screen transitions — hammer strike + tinted clouds cover, screens revealed only when all art is loaded (incl. visible 3D weapons), idle warm-up of screen art.
// V1562 C: Transition cover sized by target screen (full vs top panel), hammer hits exact center, min cloud hold 0.5s, pre-colored clouds (item blue), pop uses scale (no slide).
// V1563 C: Top-panel cover spans full screen width (mailbox right strip), full cover when leaving a full-screen screen.
// V1564 C: Upscaled transition clouds/burst (ESRGAN, 1024px), nav taps ignored while a transition runs (rapid-tap glitch).
// V1565 C: Round map bands wait for all visible art (round plates, wave mole, hippo, buttons), max 2.5s.
// V1566 C: Score screen tab / beach-neon labels re-applied in current language on open.
// V1567 G: Bright cloudless score palace background; carpet, rising clouds and score UI unchanged.
// V1568 G: Shared albums, full-screen transitions, Beach gulls, workshop-style Rhythm buttons and clipped press waves.
// V1570 G: Brighter stroke-only frame sweep; spotlights only on type selection; pill song-home button.
// V1571 G: Soft frame-only sweep in deeper matching colors, 30 percent opacity.
// V1572 G: visible build tag and resource/SW versions aligned to 1572.
// V1574 G: new loading stage/performers and source-aligned lamp, eight-bar equalizer and pad effects.
// V1575 G: lens-only alternating middle/outer paired sunglass reflections.
// V1576 G: tab dots inside the shop toggle shell; choices shifted slightly down.
// V1577 G: visible King Punch bounds and fixed shadow; weapon arrival waits for visible, ready models.
// V1578 G: King Punch shadow shares Mjolnir's fixed ground line, independently of lifted gloves.
// V1579 G: per-screen inventory shadows and idle goose mouth-synced sound.
// V1580 G: skip the idle quack MP3 quiet lead-in at mouth opening.
// V1580 G: keep King Punch's current glove transforms in the shop exit clone.
// V1581 G: compact gameplay glow, CSS contact popup and equal mailbox actions.
// V1581 G: KST daily heart/ticket delivery with 3-day catch-up and one test mail.
// V1582 G: retained shop panes, decoded first frames and unified smooth screen entry.
// V1583 G: gate startup on core art only; ignore document fragments as CSS images.
// V1583 G: replay weapon/skill/costume art and captions together on every pane entry.
// V1584 G: retain the original cover until ready; auto-retry without an asset error page.
// V1585 G: diagonal wipes replace glitch transitions, including mail/settings to home.
// V1586 G: prepare rhythm selection frames and freeze the exact song screen before returning home.
// V1587 G: automatic next-round waiting and clone-free rhythm home wipe.
// V1589 G: amateur round-one clay rig, independent hole rim, colored obstacles and restored effects.
// V1590 G: lower-hole checkerboard, selected v41, equal paired board cells and compact popup HUD.
// V1591 G: full viewport paired squares without notch or fixed HUD reservation.
// V1592 G: PANG on the matching keypad button; paired boards at95% viewport fit.
// V1593 G: joined 18-cell field, inverse control tiles and responsive six-slot HUD rails.
// V1605 G: clay character, enlarged pain-eye expression, RGB vertex colors and bomb shell centering.
// V1609 C: 3D 홈(?home3d=1 검토 전용) 바다 물결·빨간 점 알림, 화면 버전 표시를 커밋 번호와 맞춤(V1606~1608 C 는 home3d 가지 커밋).
// V1610 C: 3D 홈 바다를 실제 물결 모양으로(6겹 방향 물결 법선·하늘 반사·햇빛 반짝임·얕은 해안색·해안 거품).
// V1611 C: 3D 홈 해 이동(10분 한 바퀴·항상 낮)·그림자(섬 1초마다·두더지·구름 매 프레임)·입체 구름 5개, 그리기 반복 중복으로 걷기 동작이 멈추던 문제 수정.
// V1612 C: 3D 홈 그림자 매끄럽게(하드웨어 PCF 3x3, 두더지 전용 좁은 지도, 구름 그림자 계산식), 해 1시간·구름 초당 0.06 으로 아주 천천히.
// V1613 C: 3D 홈 놀이기구 2개(디스코 팡팡·바이킹, 임시 형태) 타기·내리기, 작은 지도 삭제(사용자 지정).
// V1614 C: 3D 홈을 기본 홈으로(?home3d=0 = 구형 홈 비교용), 검토 훅은 ?h3debug=1 에서만, iframe 초안 파일은 바탕화면 보관 폴더로 이동.
// V1615 C: 두더지팡 건물 = 아케이드 게임기(구멍 9개·게임 뿅망치 걸이·간판 상자 글자), 크기 2.84배, 시작 카메라는 아래에서 올려다보다 점프하면 보통 각도로.
// V1616 C: 두더지팡 게임기 뿅망치 가볍게(면 수 줄임)·야구공 그림(Tex_ 부품)·걸이 망치 머리 아래로, 아래 몸통 × 0.6·화면 아래 분홍 틈 × 0.5.
// V1617 C: 시작 때 일일출석 파일(daily.js)이 없으면 오류 칸에 받은 상태 기록 + 한 번 더 불러와 만들기(나머지 준비는 계속).
// V1618 C: 폰에 저장된 08:01 일일출석 'reading create' 예전 오류 기록 1회 삭제.
// V1619 C: 두더지팡 게임기 = 바로 시작(라운드 지도 없이)·구멍 = 1~8라운드(깬 구멍 빛, 지금 라운드 두더지, 가운데 보스 말)·모드 버튼 3개·화면 'OO N라운드 / BEST'.
// V1620 C: 깬 구멍 빛 = 구멍 위로 은은하게 퍼지는 빛(구멍과 같은 라운드 색).
// V1621 C: 라운드 지도 화면 완전 삭제(round-map*.js·roundmap-window.css·assets/roundmap), 띠 전환 = js/shape-transition.js, 라운드 깨면 광장으로, 리듬팡 버튼 = 시작.
// V1622 C: 게임기 정면에서 닿으면 동전 구멍으로 빨려 들어가 라운드 구멍 두더지로, 나가기 버튼(조이스틱 자리), 게임 끝나면 처음 시작 구멍에서.
// V1623 C: FPS 표시 위치 규칙 되살림(V1621 삭제 때 같이 사라져 화면 스크롤), 게임기 시작 = 구형 홈 연출 없이 바로, 동전 구멍 = 하늘색 테두리 세로 틈, 두더지 쏙 빨려 듦.
// V1624 C: V1623 C 와 같은 내용(Pages 배포 단계 일시 실패로 다시 올림).
// V1625 C: 빨려 들 때 서 있던 자세·방향 그대로, 나올 때도 동전 구멍에서 정면 보며, 동전 구멍 판 하늘색 테두리 위아래 가운데, 게임기 화면에서 간판까지 보이게.
// V1626 C: 게임기 화면으로 옮겨 갈 때 카메라가 게임기 몸통을 뚫고 지나가 화면이 가려지던 것 → 높이 올라 위로 넘어감.
// V1627 C: 나가기 = 동전 구멍에서 작게 나와 커지며, 나간 뒤 나가기 버튼 남던 버그 수정, 게임기 화면 크기 조정, 지금 라운드 구멍 금빛 깜빡임.
// V1628 C: 나가기 = 오른쪽 동전 구멍에서 화면 가운데로 나오며 커짐, 카메라는 뒤로만(좌우 안 움직임).
// V1629 C: 나가기 = 동전 구멍에서 작게(15%) 보이고 사선 한 줄로 가운데까지 나오며 커짐. 카메라 고정 값이 두더지 위치까지 바꾸던 버그 수정.
// V1630 C: 바이킹 놀이기구 삭제 → 해변 앞바다 배(Tripo), 점프 연타 날기·갑판 걷기·바다 빠지면 하트 -1·배 5분 → 광고 보면 하트 2(1시간 1번, 1분 안에) → 시작 구멍, 게임기 옆 점프 버튼이 예전 홈으로 게임 진입하던 버그 수정.
// V1631 C: 광장 우체통 삭제 → 설정 밑 메일 아이콘(빨간 점) + 상점 하트 팝업 모양의 메일 팝업, 배 보상 창도 같은 모양.
// V1632 C: 섬 반지름 12 → 16(건물 자리 그대로), 울타리·덤불·해변·배 바깥으로, 그림자 범위 넓힘.
// V1633 C: 코드로 만든 디스코 팡팡 삭제 → Tripo 디스코 팡팡(상판·받침, 배치만, 3만 면·그림 1024).
// V1634 C: 배포 정리 — 게임이 안 쓰는 옛 두더지 모델(mole-v41*.glb)·스프라이트 원본(assets/src) 저장소에서 뺌(바탕화면 에셋 보관장/배포정리_2026-11-06 보관).
// V1635 C: 날기 높이·거리 제한 없음, 높이 따라 카메라 올라가 섬이 작게 보임, 바다가 따라옴, 안개 거리 늘림, 오른쪽 높이 표시.
// V1636 C: 배 물에 잠김(수면 -0.62 빠뜨린 것), 갑판 = 배 그림 안 타원, 울타리 걸어서 못 지나감(해변↔섬은 날아서).
// V1637 C: 설정 창 새 톤 — 아이콘 9개 교체(ChatGPT 파스텔 3D), 나무판 없앰, 이름판·버튼·스위치·카드 색만 CSS로.
// V1638 C: 설정 창 가운데·메일함 테두리 통일·뒤 광장 어둡게, 설정 전환 효과 없음, 닫기 버튼 창 아래, 문의·언어·메일함 좌우 폭 = 설정 창, 종이비행기·편지(빨간 하트) 새 그림, 광장 메일 버튼은 기존 그림.
// V1639 C: 스코어 CSS 새 톤(줄 크림+금색, 리듬팡 탭 하늘색, 안내 띠 크림) + 새 간판(사용자 ChatGPT).
// V1640 C: 스코어 배경 = 놀이공원 무대, 양탄자 = 보라·노랑 새 그림(사용자 ChatGPT), 리듬팡 곡 줄·앨범 제목 새 톤.
// V1641 C: 스코어 양탄자 = 기존 크기의 95%.
// V1642 C: 스코어 배경 = 기존 궁전 그림으로 되돌림(놀이공원 배경 안 씀).
// V1643 C: 메일함 안 편지(env-*) = 새 편지 그림(읽은 편지는 흐린 회색), 광장 버튼만 기존 그림.
// V1644 C: 일일 화면 새 톤 — 새 간판·새 큰 틀(9조각), 카드 크림+금색, 미수령 크림 회색.
// V1645 C: 일일 판 비율 = 틀 그림(원·별 안 늘어남), 카드 상하좌우 가운데(49px), 안쪽 카드 작게, '매일 출석하고' 글 삭제.
// V1646 C: 일일 배경 = 새 그림(선물 방, 사용자 ChatGPT) — 옛 배경 속 두더지 없어짐.
// V1647 C: 퀘스트 CSS 새 톤(나무 갈색 → 크림+금색, 올클리어 연보라, 업적 버튼 크림).
// V1648 C: 퀘스트·업적 새 간판(빈 간판+제목 가운데)·새 배경(놀이공원 광장).
// V1649 C: 퀘스트 간판 살짝 내림(박스와 틈), 스코어처럼 커지며 위로 가는 구름(깃발·관람차 안 겹치게 가운데만).
// V1650 C: 광장 게시판(Tripo) = 스코어·일일·퀘스트 칸 3개(앞뒤), 빨간 점, 칸 누르면 그 화면. 스코어 탑·선물상자·퀘스트 판 삭제.
// V1651 C: 게시판 그림 채도 20% 낮춤(광장 크림 톤에 맞춤).
// V1652 C: 디스코 팡팡 상판·받침 3만 → 8만 면(줄일 때 생긴 음영 얼룩·울퉁불퉁 없앰).
// V1653 C: 게시판 = Blender 심플(폭 좁게), 앞에 가면 카메라 정면·반투명 손(누르면 손이 칸 누름), 스코어 칸 1위+내 순위, 광장 글자 사탕·네온+둥근 글씨체, 퀘스트 위로.
// V1654 C: 퀘스트 화면 좌우 가운데 되돌림 + 위에 붙임(세로 배치라 align·justify 축이 반대였음).
// V1655 C: 광장 두더지 = 신규 두더지(Tripo 8만 면) + 기존 뼈대 44·동작 19, 그림 색 입힘, 그림 색 조금 진하게.
// V1656 C: 광장 두더지 = 기존 두더지로 되돌림(신규 Tripo 두더지 노이즈).
// V1657 C: 배 노 젓기 — 배에 타면 왼쪽 = 노 버튼(💨, 발바닥 색), 누를수록 빨라짐, 섬 둘레 시계 방향, 저을 때 기울기, 배 뒤·옆 물결.
// V1658 C: 1000m 고래·2000m 메갈로돈 실루엣이 바다 아래 화면 모서리에서 헤엄쳐 지나감(발바닥 버튼 1.5배 크기).
// V1659 C: 고래·메갈로돈 각각 10분에 한 번 지나감, 메갈로돈은 오른쪽 위에서 왼쪽 아래로.
// V1660 C: 디스코 팡팡 새 상판(안쪽 쿠션 한 바퀴)·새 받침(누워 있던 것 바로 세움), 8만 면, 상판 = 받침 기둥 위.
// V1661 C: 배·팡팡에서 두더지 가만히(배 = 뱃머리 봄), 팡팡 20초 안에 떨어뜨리면 하트 +1(잘 안 떨어짐), 물결 배 밖 옆·뒤만, 고래·메갈로돈 화면 기준 섬 둘레 10분 한 바퀴.
// V1662 C: 디스코 팡팡·게시판 모델 주소에 버전(폰에 남은 옛 모델 대신 새로 받게).
// V1663 C: 디스코 상판 = 받침 기둥 가운데, 받침 12만 면(녹색 고리 노이즈), 배 물결 뒤 = 예전처럼 크게(배 밖)·좌우 = 조금 뒤.
// V1664 C: 디스코 팡팡 = Blender 로 다시 만듦(Tripo 얼룩 없음, 상판 2.3만·받침 1.3만 면).
// V1665 C: 팡팡 두더지 자리 안쪽(꼬리·몸 안 나옴), 튈 때 발 안 박힘, 소품·디스코 상판 그림자, 회전 아이콘 안쪽 선 보이게.
// V1666 C: 디스코 팡팡 불빛 — 돌 때 위 금색 공, 튈 때 아래 노란 전구가 색색으로 빛남.
// V1667 C: 디스코 팡팡 = 버티는 힘 100(운 없음), 20초 동안 회전 12번·점프 3번.
// V1668 C: 팡팡 시계 줄 아이콘 = 버튼과 같은 방향(남은 점프 💨 위로).
// V1669 C: 배 물보라 = 배 꼬리 바로 뒤·옆에 붙임.
// V1670 C: 광장 두더지 손 다듬기 확정(mole-clay-v45).
// V1671 C: 날 때 팔 옆으로 벌려 파닥(Flap 동작), 겨털 위치 = 겨드랑이.
// V1672 C: 첫 점프 = 기존 Jump, 공중 연타 = Flap(팔 옆으로), 파닥일 때 손가락 모음.
// V1673 C: 겨털 몸통 겉면으로(몸속에 파묻혀 안 보였음)·3배, 파닥 손가락 덜 모음(절반).
// V1674 C: 파닥일 때 겨털도 파닥(겨드랑이 뼈).
// V1675 C: 광장 두더지 파일 = 일반 몸만(폭탄 운반용 빼서 11MB → 6.1MB).
// V1676 C: 겨털 조금 위로·길이 2배로 줄임, 파닥일 때 바깥쪽으로만(몸에 안 파묻힘).
// V1677 C: 엄지 아래로 조금(0.05).
// V1678 C: 엄지 = 손등 쪽으로 밀어 넣고 검지 쪽 25도(아래로 옮긴 것 되돌림), 겨털 맨 아래 줄 삭제.
// V1679 C: 구름이 카메라를 가려 화면이 하얗던 것 → 구름을 섬·배·카메라 길 밖·더 높이로, 날거나 배 위에서는 게임기에 안 빨려 들어감.
// V1680 C: 고래·메갈로돈 높이 따라 크기(메갈로돈 = 고래 2배), 나타난 뒤 내려와도 10분 유지, 화면 모서리에서 헤엄쳐 들어옴.
// V1681 C: 겨털 풍성하게(가닥 4벌 더), 팔 밑까지 틈 없이, 아래 끝 둥글게.
// V1682 G: Score carpet fits within the screen and sits lower; plaza mole smiles periodically while idle.
// V1689 G: Four independent hair/color appearances; 3D beach actors and ImageGen rim; corrected RGB color layout.
// V1688 G: Continuous full-body dance, slow head-first sea creatures, musical-note meshes and shimmering rhythm sign.
// V1690 G: Sand beach, continuous ocean, combo turns and reactive hair; clear text-only signs, gentle warm entrance flow and corrected beach/water landing.
// V1691 G: gold3D in original sprite boxes; hammer2D preserved; weapons in front of HUD; matched plaza label sizes.
// V1692 G: matching gold clones, ImageGen enhancement lightning, smooth fur and physical rhythm entrance.
// V1807 C: plaza arcade mallet red head smoother (decimate 0.15 -> 0.6).
// V1808 C: stone fist idle in 3D (picked angle), 2x game 3D resolution, softer enhance glow; shop/inventory stone fist hi-res matte with camera-facing light; owned cell uses 3D pair.
// V1809 C: inventory page flicker fix, 3D hammer owned cell, costume sizes, double-hit gloves front, mailbox claimed cleanup after 5 min.
// V1810 C: shop costume sizes matched and centered, Time Keeper front view with cape sway.
// V1811 C: start hole ripple fix, one armpit hair strand each side, Time Keeper cape/watch motion.
// V1812 C: Rhythm Pang beach moles 2-4 outfits (Time Keeper, Dojo with gloves, Safe Chance), finger tweaks, lane hand clipping fix.
// V1813 C: beach idle life, top status, beach skills (shield/targeting/AI), 3D buttons.
// V1814 C: beach skills cooldown/AI timer, layout, surprised eyes, dojo jump arms.
// V1815 C: beach status on horizon (50%), hands stay on rim when hit.
// V1816 C: status 70% transparent, back buttons in panel corner, ticket badge centered.
// V1817 C: difficulty X in card, lyrics short-gap hold, skill press sink.
// V1818 C: type-select 4 colored stage lights (2 beside camera hole).
// V1819 C: type-select dancing friends (spiky/curly), soft floor-limited stage light.
// V1820 C: style/script keep fetching on timeout (no old buttons), friend tweaks.
// V1821 C: type-select Hop/Twist/Robot dances.
// V1822 C: neon lyrics under rhythm bar, inner board up 15px, pressed-pad ripple centered, MISS no rise, image retry and image carry-over between versions.
// V1823 C: type-select moles lit by all four colored spotlights.
// V1824 C: neon dancing-mole prototype (?neon2=1).
// V1825 C: neon dancing-mole mode is now the default (?neon2=0 = old).
// V1826 C: lighter neon dance mode, pressed pads visible.
// V1827 C: neon dance stage lights, pads, combo stage.
// V1828 C: neon spotlight colors = button colors, no mole halo.
// V1829 C: neon laser only on hits, lighter stage effects.
// V1830 C: neon pre-rendered moles, idle lights off, bottom buttons centered, no flow/waves.
// V1831 C: sharper neon mole sprites, spotlight tint.
// V1832 C: neon chord gold, later turns dimmed.
// V1833 C: neon lane colors mint/white/lavender.
// V1834 C: neon inner button rings match new lane colors.
// V1835 C: wider neon GREAT/GOOD windows.
// V1836 C: neon mole side-rim light.
// V1837 C: neon side light outer edges only.
// V1838 C: neon mole lighting reverted to V1835.
// V1839 C: neon mole lighting back to V1830.
// V1840 C: neon pads behind opaque moles.
// V1841 C: plaza repair vest 0.1cm lower, lifts with elbows.
// V1842 C: vest lift on flap x0.7, rhythm entry dance and beach jump.
// V1843 C: dance vest lift by higher elbow (orange 0.7, safe chance 0.45), safe chance vest rigid like orange.
// V1844 C: dance hop vest by higher arm, time keeper necklace like vests, straight/angry brows.
// V1845 C: straight brows a little lower.
// V1846 C: neon dancer wears base costume (navy skirt vest, sunglasses, gold), skirt sway, vest lifts with arms.
// V1847 C: neon costume black + neon piping, purple star sunglasses with hit glint, necklace behind vest, hop arm lower.
// V1848 C: brighter loading screen, neon sunglasses pink star / green round random, glowing neon piping.
// V1849 C: rhythm exit stops music at once, beach mole 2/3 sunglasses + red/blue hair, mole 3 black dojo.
// V1850 C: beach moles sharper (dpr cap 1.25 -> 1.6).
// V1851 C: beach mole 3 = neon costume (pink vest, blond), beach glasses rims + jump glint, star glasses closer.
// V1852 C: costume file renamed (phones kept old cached glb), lens back faces culled (even transparency).
// V1853 C: neon sunglasses rims (star yellow, round black) like beach.
// V1854 C: neon PERFECT pop, neon star sunglasses spin, beach #4 straw hat (jump pop + face shade).
// V1855 C: new perm hair (beach #3 wind+jump, rhythm entry friend, whack moles), pink result popup boxes.
// V1856 C: beach wind left-to-right for all hair, perm flutter (no wriggle), straw hat brim sways.
// V1857 C: beach extras (sand, wave beat, sunset, gull shadow, beach ball x2, strong wind, splash words, wave progress), stronger hair wind, perm head-bone fix, neon exit silence fix.
// V1858 C: clear the saved (already fixed) bGame.silence error line once.
// V1859 C: beach ball = enemy weapon (HARD only, random time, from bottom edge, miss sinks in sea 5s), wave progress and beat foam removed, softer miss wobble.
// V1860 C: straw hat on plaza and rhythm entry mole (face shade, jump hop), bigger perm sway, vest/cape hem sway (beach, entry, plaza).
// V1861 C: plaza mole keeps a short mohawk under the straw hat (visible when the hat hops off).
// V1862 C: plaza mohawk fully hidden under the hat (no back lump); forehead/top mohawk springs to full length only while the hat hops off.
// V1863 C: rhythm entry dancer mohawk like the plaza (hidden under hat, springs up while the hat hops).
// V1864 C: pang cannon start fix (ocean shader line), hat no longer flies off on teleport, faster hat drop, hat-height face shade, spring mohawk, vest hem no longer sinks into body, brighter pink result boxes, arcade mole hides mohawk.
// V1865 C: stone fist extra (simultaneous-hit) fists drawn opaque, same stone color.
// V1866 C: mohawk lower part stays hidden unless the hat is well off (no back poke while walking).
// V1867 C: mohawk fully hidden until the hat is well off; straw hat sits 0.07 lower (plaza, entry).
// V1868 C: hat seated deeper only on the plaza intro (no hop there), mohawk grows only when the hat is nearly off, beach ball 1.2x with PANG and grade word on hit.
// V1869 C: neon gold mole for simultaneous notes (gold hair and vest), beach ball slower and behind weapons.
// V1870 C: neon gold mole lighter (star, 2 dances), song 2 suit mole (fedora, tie, square glasses, hat/tie sway), mohawk springs up with hat, plaza/entry hat tweaks.
// V1871 C: song 2 round glasses 85% (stay under the fedora brim), plaza mohawk 10% shorter.
// V1872 C: plaza mohawk another 10% shorter.
// V1873 C: back-of-head mohawk stays hidden unless the hat is nearly fully off (plaza, entry).
// V1874 C: back-of-head mohawk shows short when the hat lifts (no bald), lowest strands below the brim removed.
// V1875 C: beach ball judged at the tap moment inside the target, shop door opens inward, plaza buildings solid while flying.
// V1876 C: plaza mole has body thickness when walking (real shop/rhythm walls), island slopes solid while flying.
// V1877 C: beach FPS (no per-grain reflow, sunset written only on change), stuck sand after quitting from pause, plaza resolution adapts 1.25-2x.
// V1878 C: portrait everywhere except the plaza and the whack game (catch-in-order stays portrait), rotate notice for rhythm/cannon.
// V1879 C: neon per-song moles - song 1 beach repair mole, song 2 straw-hat mole, song 4 suit (neon glasses).
// V1880 C: neon song 5 = beach perm mole (pink vest), gold mole vests turn yellow on songs 1/2/5.
// V1881 C: on-screen version label (build-tag) brought up to date (was stuck at V 1874 C).
// V1882 C: neon songs 1/2 vest hems sway outward and lift with the arms like the neon vest.
// V1883 C: neon FPS - at most one new dance sprite drawn per frame (borrow a nearby frame), gold sprites warmed first.
// V1884 C: neon moles back on phones (bone count back to 57, under the 256 uniform limit), previous song's mole set freed on song change.
// V1885 C: neon 10-combo jump spin + whirl, long notes (HOLD) on songs 4-6, GREAT timing bar green.
// V1886 C: ~3s long notes in simpler spots, 20-combo tornado, HOLD shown first + release point, neon combo brightening (zone tints removed), entry lights -30%, beach volleyball rally from song 4.
// V1887 C: neon tornado spins around the vertical axis (12 pre-drawn directions), no '3D plaza preparing' text.
// V1888 C: long notes only in corner lanes, notes during a hold moved away from the held corner, max 4 buttons at once.
// V1889 C: loading screen stays after GET NOW until the plaza is ready (no black screen/empty box), long-note 3-2-1 countdown.
// V1890 C: plaza wait safety timer (20s) starts at the GET NOW tap, not page open.
// V1891 C: neon stage haze removed, stronger combo brightening, previous song mole set freed before building the next (phone freeze).
// V1892 C: neon background stays dark; buttons/pads brighten 5% per 10 combo; frame glow by combo step + beat pulse.
// V1893 C: neon frame glow aligned to the big frame line, spreads outward per combo step, beat ring grows outward.
// V1894 C: rhythm game loads like pang cannon - beach/neon/entry mole 3D freed on exit, rebuilt on next entry.
// V1895 G: Mole Pang entry/exit resources and Pang Cannon muzzle charge, flash, and recoil.
// V1896 G: arcade jacket isolation and Pang Cannon shared hearts, alert art, and smaller cannon.
const CACHE = 'mole-game-v2307-C';

// 화면별 BGM(audio/bgm-*.mp3)은 v275 부터 SHELL 에 포함 — 기본 켜짐(v272)이라 항상 필요하고,
// 캐시가 안 돼 있으면 오프라인/느린망에서 재생 실패했음.
// vendor/face_mesh/*(약 10MB, 얼굴인식)는 SHELL 제외 — 사람두더지 메이커 처음 열 때만 필요.
// 처음 요청될 때 아래 fetch 핸들러가 알아서 캐시한다.
const SHELL = [
  './home3d.css',
  './ticket.css',
  './js/home3d-rhythm-tunnel.js',
  './js/home3d-renderer.js',
  './js/home3d-layout.js',
  './js/home3d-signs.js',
  './assets/rhythm/beach-sand-hole-v1690/hole-back.png',
  './assets/rhythm/beach-sand-hole-v1690/hole-front.png',
  './assets/rhythm/beach-sand-hole-v1690/hole-occlusion.png',
  './assets/rhythm/beach-sand-hole-v1690/geometry.json',
  './js/mole-appearances.js',
  './js/rhythm-beach-moles.js',
  './js/rhythm-beach-stunts.js',
  './assets/characters-v1689/mole-game-smile.glb',
  './assets/characters-v1689/hair-mohawk.glb',
  './assets/characters-v1689/hair-spiky.glb',
  './assets/characters-v1689/hair-curly.glb',
  './assets/characters-v1689/hair-forelock.glb',
  './js/rhythm-type-mole.js',
  './js/rhythm-dance-beats.js',
  './assets/home3d/mole-rhythm-dance-v2.glb',
  './clay-round1-local.css',
  './order-game.css',
  './arcade-skin.css',
  './cyber-skin.css',
  './js/arcade-lights.js',
  './js/clay-fx.js',
  './assets/cyber-v2296/dirt-hole.webp',
  './assets/cyber-v2296/fart-smoke.webp',
  './assets/cyber-v2296/key.webp',
  './assets/cyber-v2296/key-hit.webp',
  './assets/cyber-v2296/key-miss.webp',
  './assets/arcade-v2290/cabinet.webp',
  './assets/arcade-v2290/cap-any.webp',
  './assets/arcade-v2290/cap-blue.webp',
  './assets/arcade-v2290/cap-lime.webp',
  './assets/arcade-v2290/cap-mint.webp',
  './assets/arcade-v2290/cap-violet.webp',
  './assets/arcade-v2290/hole.webp',
  './assets/arcade-v2290/rim-blue.webp',
  './assets/arcade-v2290/rim-lime.webp',
  './assets/arcade-v2290/rim-mint.webp',
  './assets/arcade-v2290/rim-violet.webp',
  './assets/arcade-v2290/tile.webp',
  './assets/round-hats/hats-v2299.bin',
  './assets/round-moles-lite/curly-old-v2290.glb',
  './assets/round-moles-lite/drink-v2290.glb',
  './assets/round-moles-lite/mole-v2290.glb',
  './assets/round-moles-lite/perm-v2290.glb',
  './assets/round-moles-lite/phone-v2290.glb',
  './assets/round-moles-lite/smoke-v2290.glb',
  './assets/round-moles-lite/spiky-v2290.glb',
  './assets/round-moles-lite/thief-v2290.glb',
  './js/order-game.js',
  './js/clay-rig-math.js',
  './js/clay-rig-runtime.js',
  './js/clay-round1-local.js',
  './assets/checkerboard-v1590/cell-0.webp',
  './assets/checkerboard-v1590/cell-1.webp',
  './assets/checkerboard-v1590/cell-2.webp',
  './assets/checkerboard-v1590/cell-3.webp',
  './assets/checkerboard-v1590/cell-4.webp',
  './assets/checkerboard-v1590/cell-5.webp',
  './assets/checkerboard-v1590/cell-6.webp',
  './assets/checkerboard-v1590/cell-7.webp',
  './assets/checkerboard-v1590/cell-8.webp',
  './assets/checkerboard-v1590/floor-mask.webp',
  './assets/checkerboard-v1590/mole-clay-v43.glb',
  './assets/clay-round1-local/field.webp',
  './assets/clay-round1-local/hole-back.webp',
  './assets/clay-round1-local/hole-front.webp',
  './assets/clay-round1-local/mole-belly-v15.glb',
  './rhythm-type-lighting-v1569.css',
  './js/rhythm-type-lighting-v1569.js',
  './assets/rhythm/type-lights-v1569/stage-dark.webp',
  './assets/rhythm/type-lights-v1569/mount.webp',
  './assets/rhythm/type-lights-v1569/heads-six-poses.webp',
  './assets/rhythm/type-lights-v1569/beams-four.webp',
  './assets/rhythm/type-lights-v1569/stars-eight.webp',
  './rhythm-buttons-v1568.css',
  './js/rhythm-button-feedback-v1568.js',
  './js/shop-models-v1509.js',
  './js/game-cannon-model-v1509.js',
  './js/game-hammer-models.js',
  './assets/weapon-vfx-v1692/lightning-imagegen.png',
  './assets/characters-v1692/mole-clay-v47-smile.glb',
  './assets/characters-v2218/mole-clay-v48-grow.glb',
  './assets/home3d/mole-costume-glasses-round-v2223.glb',
  './assets/home3d/mole-costume-glasses-star-v2223.glb',
  './js/mole-growth.js',
  './assets/home3d/mole-arcade-repair.glb',
  './assets/characters-v1692/mole-rhythm-dance-v2.glb',
  './assets/characters-v1727/mole-game-smile.glb',
  './assets/characters-v1729/behavior-smoke.glb',
  './assets/characters-v1725/behavior-drink.glb',
  './assets/characters-v1694/behavior-smoke.glb',
  './assets/characters-v1694/behavior-phone.glb',
  './assets/characters-v1694/behavior-thief.glb',
  './assets/home3d/islands/island_east.glb',
  './js/game-sfx.js',
  './audio/star-sfx-v2270.mp3',
  './audio/cannon-sfx-v2270.mp3',
  './audio/cannon-aihit1-v2289.mp3',
  './audio/cannon-aihit2-v2289.mp3',
  './audio/cannon-aihit3-v2289.mp3',
  './audio/cannon-missile-v2283.mp3',
  './audio/cannon-fleetdrum1-v2283.mp3',
  './audio/cannon-fleetdrum2-v2283.mp3',
  './audio/pang-cannon/sea-v2270.mp3',
  './assets/observatory-v2270/dance-wave.webp',
  './assets/observatory-v2270/dance-kick.webp',
  './assets/observatory-v2270/dance-spin.webp',
  './assets/observatory-v2270/icon-book.webp',
  './assets/observatory-v2280/icon-scope.webp',
  './assets/home2/wide-purple.png',
  './assets/observatory-v2293/cards-back.webp',
  './assets/observatory-v2293/cards-simple-small.webp',
  './assets/observatory-v2293/cards-simple.webp',
  './assets/observatory-v2293/leaves.webp',
  './assets/observatory-v2293/milky-way.webp',
  './assets/observatory-v2294/gear.webp',
  './assets/observatory-v2294/planet.webp',
  './assets/observatory-v2294/ring.webp',
  './assets/observatory-v2294/room.webp',
  './assets/observatory-v2294/saturn.webp',
  './js/star-sea.js',
  './js/star-observatory.js',
  './js/star-observatory-game.js',
  './assets/home3d/cheomseongdae-v2155.glb',
  './assets/home3d/observatory-telescope.glb',
  './assets/home3d/observatory-sky.json',
  './assets/home3d/observatory-questions.json',
  './assets/home3d/observatory-sky.LICENSE.txt',
  './assets/home3d/islands/island_west.glb',
  './assets/home3d/islands/island_south.glb',
  './assets/home3d/islands/island_north.glb',
  './assets/home3d/islands/islands-walk.json',
  './assets/home3d/islands/smoke_puff.glb',
  './assets/home3d/islands/island_west_volcano.glb',
  './assets/result/mole-result-medal-clear.webp',
  './assets/result/mole-result-fireworks-clear.webp',
  './assets/result/mole-result-trophy-clear.webp',
  './assets/result/mole-result-three-hearts.webp',
  './assets/result/fever-stars.webp',
  './assets/result/fever-medal.webp',
  './assets/result/fever-confetti.webp',
  './assets/ui-approved-v1509/shop-tab-sword.png',
  './assets/ui-approved-v1509/shop-tab-skill-orb.png',
  './assets/skill-tab-layers-20261030/hand-v2157.png',
  './assets/skill-tab-layers-20261030/ring-matte-gold-2x.png',
  './assets/skill-tab-v1519/ring-repaired-v2157.png',
  './assets/skill-tab-v1519/lightning-atlas.png',
  './assets/skill-tab-v1519/lightning-1.png',
  './assets/skill-tab-v1519/lightning-2.png',
  './assets/skill-tab-v1519/lightning-3.png',
  './assets/skill-tab-v1519/lightning-4.png',
  './assets/skill-tab-v1519/lightning-5.png',
  './assets/ui-approved-v1509/shop-tab-costume.png',
  './assets/shop-models-v1509/hammer-v5-batched-v1509.glb',
  './assets/shop-models-v1509/goldhammer-v18-batched-v1520.glb',
  './assets/shop-models-v1509/cannon-v1-batched-v1509.glb',
  './assets/shop-models-v1509/kingpunch-stone.glb',
  './assets/weapon-stills-v1509/cannon-hero.png',
  './assets/weapon-stills-v1509/cannon-front.png',
  './assets/weapon-stills-v1509/goldhammer-front.png',
  './assets/weapon-stills-v1509/goldhammer-15.png',
  './assets/weapons/kingpunch-ingame-pair-v2118.webp',
  './assets/workshop/goose-clay-v1741/goose-idle.webp',
  './assets/shop-ui-v1452/coin-option-01.png',
  './assets/score/bg-palace-bright-v1567.webp',
  './assets/score/icon-close-red.svg',
  './assets/score/icon-back-red.svg',
  './assets/score/icon-help-blue.svg',
  './assets/inventory/ui-v1379/title-blue-9slice-v1508.svg',
  './assets/score/card-1-clean-75c39b75eb.svg',
  './assets/score/card-2-clean-6cf5c67ce5.svg',
  './assets/score/card-3-clean-aa5a6fdc34.svg',
  './assets/score/icon-info-blue.svg',
  './assets/score/notice-frame-9slice-v1496.svg',
  './js/item-inventory.js',
  './js/shop-scenery-v1486.js',
  './assets/shop-background-v1486/market-v1558.jpg',
  './assets/ui-transition-v1561/cloud.webp',
  './assets/ui-transition-v1561/cloud-blue.webp',
  './assets/ui-transition-v1561/cloud-sky.webp',
  './assets/ui-transition-v1561/cloud-pink.webp',
  './assets/ui-transition-v1561/cloud-orange.webp',
  './assets/ui-transition-v1561/cloud-purple.webp',
  './assets/ui-transition-v1568/cloud-green.webp',
  './assets/ui-transition-v1568/cloud-teal.webp',
  './assets/ui-transition-v1568/cloud-red.webp',
  './assets/ui-transition-v1561/burst.webp',
  './assets/shop-background-v1486/night.jpg',
  './assets/skills/shop-hd-v1484/shield-clean.webp',
  './assets/skills/shop-hd-v1484/targeting-clean.webp',
  './assets/skills/shop-hd-v1484/ai-clean.webp',
  './assets/skills/shop-hd-v1484/set-triangle-clean.webp',
  './js/asset-loader-v1477.js',
  './assets/ui-approved-v1476/ticket-stack-08.webp',
  './assets/ui-approved-v1476/ticket-stack-02.webp',
  './assets/ui-approved-v1476/ticket-stack-11.webp',
  './assets/ui-approved-v1476/ticket-stack-14.webp',

  './assets/shop-ticket-options/ticket-option-01.png',
  './assets/shop-ticket-options/ticket-option-09.png',
  './assets/game-image-manifest-v1470.json',
  './assets/shop-ui-v1452/coin-single.png',
  './assets/shop-ui-v1452/coin-stack-three.png',
  './assets/shop-ui-v1452/coin4-source.png',
  './assets/shop-ui-v1452/coin4-button-left.png',
  './assets/shop-ui-v1452/coin4-toggle-right.png',
  './assets/shop-ui-v1452/coin-option-01-bright20.png',
  './assets/shop-ui-v1452/coin-option-05-bright20.png',
  './assets/shop-ui-v1452/coin-option-06-bright20.png',
  './assets/shop-ui-v1452/coin-option-09-bright20.png',
  './assets/shop-ui-v1452/ticket-single.png',
  './assets/ui-approved-v1476/ticket-single.webp',
  './assets/workshop/notice-clean-v2.png',
  './assets/workshop/exclamation-blue-v1.png',
  './assets/inventory/ui-v1379/help-round-transparent.webp',
  './assets/inventory/ui-v1379/ability-pill-transparent.webp',
  './assets/inventory/ui-v1379/equip-pill-transparent.webp',
  './assets/inventory/ui-v1379/grade-basic.webp',
  './assets/inventory/bag-heart-30.png',
  './assets/inventory/ui-v1379/icon-eye-original.webp',
  './assets/inventory/ui-v1379/icon-impact-original.webp',
  './assets/inventory/ui-v1379/icon-shield-original.webp',
  './assets/rhythm/ui/ic-ticket-note-v1424.webp',
  './assets/inventory/ui-v1379/pill-blue-w42-v1412.webp',
  './assets/inventory/ui-v1379/pill-blue-w65-v1412.webp',
  './assets/workshop/w-alipunch-idle-clay-v1739.png',
  './assets/workshop/ham-gold-v1407.webp',
  './assets/workshop/ham-gold-zap1-v1409.webp',
  './assets/workshop/ham-gold-zap2-v1409.webp',
  './assets/workshop/ham-gold-zap3-v1409.webp',
  './assets/workshop/ham-gold-zap4-v1409.webp',
  './assets/workshop/ham-gold-zap5-v1409.webp',
  './assets/workshop/ham-gold-zap6-v1409.webp',
  './assets/weapons/goldpaw-zap1-v1409.webp',
  './assets/weapons/goldpaw-zap2-v1409.webp',
  './assets/weapons/goldpaw-zap3-v1409.webp',
  './assets/weapons/goldpaw-zap4-v1409.webp',
  './assets/weapons/goldpaw-zap5-v1409.webp',
  './assets/weapons/goldpaw-zap6-v1409.webp',
  './assets/weapons/goldpaw-90-zap1-v1409.webp',
  './assets/weapons/goldpaw-90-zap2-v1409.webp',
  './assets/costume/char-blue_bears-v1406.webp',
  './assets/costume/char-blue_bears-blink-v1406.webp',
  './assets/costume/char-mount_stars-blink-v1406.webp',
  './assets/costume/char-cloud_cups-blink-v1406.webp',
  './assets/costume/char-mount_stars-v1406.webp',
  './assets/costume/char-cloud_cups-v1406.webp',
  './assets/costume/outfit-blue_bears.png',
  './assets/costume/outfit-mount_stars.png',
  './assets/costume/outfit-cloud_cups.png',
  './assets/costume-preview/hold-time-v2242.glb',
  './assets/costume-preview/hold-time-v2242-outfit.png',
  './assets/costume-preview/hold-time-v2242-worn.png',
  './assets/costume-preview/safe-chance.glb',
  './assets/costume-preview/safe-chance-outfit.png',
  './assets/costume-preview/safe-chance-worn.png',
  './assets/costume-preview/double-hit-vest-v2241.glb',
  './assets/costume-preview/double-hit-vest-v2241-outfit.png',
  './assets/costume-preview/double-hit-vest-v2241-worn.png',
  './assets/inventory/ui-v1379/approved-mallet-redend-v1405.webp',
  './assets/inventory/skill-v1403/tab-cream.webp',
  './assets/inventory/skill-v1403/tab-orange.webp',
  './assets/home-btn-matte-v1405.png',
  './assets/score/btn-undo-matte-v1405.png',
  './assets/inventory/skill-v1403/case.webp',
  './assets/inventory/skill-v1403/slotpanel.webp',
  './assets/inventory/skill-v1403/slotring.webp',
  './assets/inventory/skill-v1403/card.webp',
  './assets/inventory/skill-v1403/countbox.webp',
  './assets/skills/targeting-v1403.png',
  './assets/workshop/w-cannon-v1398.png',
  './assets/workshop/w-cannon-front-v1435.png',
  './assets/workshop/w-goldhammer-v1398.png',
  './assets/workshop/w-alipunch-v1398.png',
  './assets/inventory/ui-v1379/plate-basic-clean-v1412.webp',
  './assets/inventory/ui-v1379/plate-rare-clean-v1412.webp',
  './assets/inventory/ui-v1379/plate-epic-clean-v1412.webp',
  './assets/inventory/ui-v1379/plate-legend-clean-v1412.webp',
  './assets/inventory/ui-v1379/grade-rare.webp',
  './assets/inventory/ui-v1379/grade-epic.webp',
  './assets/inventory/ui-v1379/grade-legend.webp',
  './assets/inventory/ui-v1379/approved-mallet.webp',
  './assets/weapons/mallet-clay-v1739.png',



  './js/rhythm-status-art.js',
  './js/rhythm-status-fx.js',
  './assets/rhythm/status-perfect-v1237/star.png',
  './assets/rhythm/status-perfect-v1237/star-map.png',
  './assets/rhythm/status-perfect-v1237/shell.png',
  './assets/rhythm/status-perfect-v1237/crab.png',
  './assets/rhythm/status-perfect-v1237/crab-map.png',
  './assets/rhythm/status-perfect-v1237/gull.png',
  './assets/rhythm/status-perfect-v1237/gull-map.png',
  './assets/rhythm/ui-status-v1232/clock.png',
  './assets/rhythm/ui-status-v1230/score-box.png',
  './assets/rhythm/ui-status-v1230/score-icons.png',
  './assets/rhythm/ui-status-v1230/judgement-box.png',
  './assets/rhythm/ui-status-v1230/judgement-icons.png',
  './assets/rhythm/ui-status-v1230/combo-box.png',
  './assets/rhythm/ui-status-v1230/combo-icons.png',
  './assets/rhythm/ui-status-v1230/time-box.png',
  './assets/rhythm/ui-status-v1230/time-icons.png',
  './assets/rhythm/ui/d-frame-neon-song-cloud-v1224.svg',
  './assets/rhythm/ui/d-frame-neon-difficulty-cloud-v1224.svg',
  './assets/rhythm/ui/d-frame-beach-song-v1220.svg',
  './assets/rhythm/ui/go-frame-beach-blue-v1227.png',
  './assets/rhythm/ui/go-frame-neon-v1198.png',
  './assets/rhythm/ui/go-inner-neon-v1198.png',
  './assets/rhythm/ui/p-frame-neon-v1197.png',
  './assets/rhythm/ui/p-frame-neon-straight-v1216.png',
  './assets/rhythm/ui/p-inner-neon-v1197.png',
  './assets/rhythm/ui/p-frame-clean-v1196.png',
  './assets/rhythm/ui/btn-neon-type-v1211.png',
  './assets/rhythm/ui/d-frame-type-clean-v1210.png',
  './js/rhythm-beach.js',
  './js/rhythm-beach-ocean.js',
  './js/round-hats.js',
  './assets/rhythm/beach-v1172/sea-atlas.webp',
  './assets/rhythm/beach-v1172/target-1.svg',
  './assets/rhythm/beach-v1172/target-2.svg',
  './assets/rhythm/beach-v1172/target-3.svg',
  './assets/rhythm/beach-v1172/target-4.svg',
  './assets/rhythm/beach-target-v1250/target-1.svg',
  './assets/rhythm/beach-target-v1250/target-2.svg',
  './assets/rhythm/beach-target-v1250/target-3.svg',
  './assets/rhythm/beach-target-v1250/target-4.svg',
  './assets/rhythm/type-cyber-bg-clean-v1213.webp',
  './assets/rhythm/albums-v1791/le-monde-attendra-demain.webp',
  './assets/rhythm/albums-v1791/meet-me-halfway.webp',
  './assets/rhythm/albums-v1791/paper-engine-ride.webp',
  './assets/rhythm/albums-v1791/the-world-is-wide.webp',
  './assets/rhythm/albums-v1791/be-my-destiny.webp',
  './assets/rhythm/albums-v1791/take-this-night-around.webp',

  './js/rhythm-lyrics.js',
  './audio/rp/le-monde-attendra-demain-lyrics.json',
  './audio/rp/meet-me-halfway-lyrics.json',
  './audio/rp/paper-engine-ride-lyrics.json',
  './audio/rp/the-world-is-wide-lyrics.json',
  './audio/rp/be-my-destiny-lyrics.json',
  './audio/rp/take-this-night-around-lyrics.json',
  './audio/rp/paper-engine-ride.mp3',
  './audio/rp/paper-engine-ride.json',
  './audio/rp/the-world-is-wide.mp3',
  './audio/rp/the-world-is-wide.json',
  './audio/rp/le-monde-attendra-demain-a.json',
  './audio/rp/meet-me-halfway-a.json',
  './audio/rp/paper-engine-ride-a.json',
  './audio/rp/the-world-is-wide-a.json',
  './audio/rp/be-my-destiny.mp3',
  './audio/rp/be-my-destiny.json',
  './audio/rp/be-my-destiny-a.json',
  './audio/rp/take-this-night-around.mp3',
  './audio/rp/take-this-night-around.json',
  './audio/rp/take-this-night-around-a.json',
  './assets/rhythm/bg-beach-calm-v2299.webp',
  './assets/rhythm/captain-vest-v2299.bin',
  './assets/rhythm/afro-toppers-v2300.bin',
  './assets/rhythm/ui-status-v1164/score.png',
  './assets/rhythm/ui-status-v1164/judgement.png',
  './assets/rhythm/ui-status-v1164/combo.png',
  './assets/rhythm/ui-status-v1164/time.png',
  './assets/loading-clay-v1744/stage-2x.webp',
  './assets/loading-clay-v1745g/front-panel-clean.webp',
  './audio/rp/meet-me-halfway.mp3',
  './audio/rp/meet-me-halfway.json',
  './assets/rhythm-b/button-face-v1120/face-0.svg',
  './assets/rhythm-b/button-face-v1120/face-1.svg',
  './assets/rhythm-b/button-face-v1120/face-2.svg',
  './assets/rhythm-b/button-face-v1120/face-3.svg',
  './assets/rhythm-b/button-face-v1120/face-4.svg',
  './assets/rhythm-b/button-face-v1120/face-5.svg',
  './assets/rhythm-b/button-face-v1120/face-6.svg',
  './assets/rhythm-b/button-face-v1120/face-7.svg',
  './assets/rhythm-b/button-face-v1120/face-8.svg',

  './assets/rhythm-b/combo-core-mask-v1124.svg',
  './assets/rhythm-b/combo-inner-frame-v1124.svg',
  './assets/rhythm-b/upper-core-v1124/core-0.svg',
  './assets/rhythm-b/upper-core-v1124/core-1.svg',
  './assets/rhythm-b/upper-core-v1124/core-2.svg',
  './assets/rhythm-b/upper-core-v1124/core-3.svg',
  './assets/rhythm-b/upper-core-v1124/core-4.svg',
  './assets/rhythm-b/upper-core-v1124/core-5.svg',
  './assets/rhythm-b/upper-core-v1124/core-6.svg',
  './assets/rhythm-b/upper-core-v1124/core-7.svg',
  './assets/rhythm-b/upper-core-v1124/core-8.svg',

  './assets/rhythm-b/button-base-v1118/press-0.svg',
  './assets/rhythm-b/button-base-v1118/press-1.svg',
  './assets/rhythm-b/button-base-v1118/press-2.svg',
  './assets/rhythm-b/button-base-v1118/press-3.svg',
  './assets/rhythm-b/button-base-v1118/press-4.svg',
  './assets/rhythm-b/button-base-v1118/press-5.svg',
  './assets/rhythm-b/button-base-v1118/press-6.svg',
  './assets/rhythm-b/button-base-v1118/press-7.svg',
  './assets/rhythm-b/button-base-v1118/press-8.svg',

  './assets/rhythm-b/button-base-v1118/base-0.svg',
  './assets/rhythm-b/button-face-v1124/face-0.svg',
  './assets/rhythm-b/button-base-v1118/base-1.svg',
  './assets/rhythm-b/button-face-v1124/face-1.svg',
  './assets/rhythm-b/button-base-v1118/base-2.svg',
  './assets/rhythm-b/button-face-v1124/face-2.svg',
  './assets/rhythm-b/button-base-v1118/base-3.svg',
  './assets/rhythm-b/button-face-v1124/face-3.svg',
  './assets/rhythm-b/button-base-v1118/base-4.svg',
  './assets/rhythm-b/button-face-v1124/face-4.svg',
  './assets/rhythm-b/button-base-v1118/base-5.svg',
  './assets/rhythm-b/button-face-v1124/face-5.svg',
  './assets/rhythm-b/button-base-v1118/base-6.svg',
  './assets/rhythm-b/button-face-v1124/face-6.svg',
  './assets/rhythm-b/button-base-v1118/base-7.svg',
  './assets/rhythm-b/button-face-v1124/face-7.svg',
  './assets/rhythm-b/button-base-v1118/base-8.svg',
  './assets/rhythm-b/button-face-v1124/face-8.svg',

  './assets/rhythm-b/glass-lower-v1109/lower-0.png',
  './assets/rhythm-b/glass-lower-v1109/lower-1.png',
  './assets/rhythm-b/glass-lower-v1109/lower-2.png',
  './assets/rhythm-b/glass-lower-v1109/lower-3.png',
  './assets/rhythm-b/glass-lower-v1109/lower-4.png',
  './assets/rhythm-b/glass-lower-v1109/lower-5.png',
  './assets/rhythm-b/glass-lower-v1109/lower-6.png',
  './assets/rhythm-b/glass-lower-v1109/lower-7.png',
  './assets/rhythm-b/glass-lower-v1109/lower-8.png',

  './',
  './index.html',
  './style.css',
  '../cosmic-theme.css',
  '../common/settings.css',
  '../common/settings.js',
  '../common/i18n.js',
  './js/i18n-strings.js',
  './manifest.json',
  './icons/icon-192-duo.png',
  './icons/icon-512-duo.png',
  './icons/icon-192-duo-mask.png',
  './icons/icon-512-duo-mask.png',
  './assets/avatar-mole.png',
  './assets/avatar-hippo.png',
  './assets/cloud1.png',
  './assets/cloud2.png',
  './assets/hammer.png',
  './assets/weapons/cannon-a1.png',
  './assets/weapons/cannon-a2.png',
  './assets/weapons/cannon-a3.png',
  './assets/weapons/cannon-a4.png',
  './assets/weapons/cannon-a5.png',
  './assets/weapons/cannon-ball.png',
  './assets/weapons/cannon-fx1.png',
  './assets/weapons/cannon-fx4.png',
  './assets/weapons/cannon-fx5.png',
  './assets/weapons/goldpaw-v1382.webp',
  './assets/weapons/cannon-a1-nol-v1392.png',
  './assets/weapons/cannon-a2-nol-v1392.png',
  './assets/weapons/cannon-a3-nol-v1392.png',
  './assets/weapons/cannon-a3-mirror-nol-v1392.png',
  './assets/weapons/cannon-a4-nol-v1392.png',
  './assets/weapons/cannon-a4-mirror-nol-v1392.png',
  './assets/weapons/cannon-a5-nol-v1392.png',
  './assets/weapons/cannon-intro-body-nol-v1392.png',
  './assets/weapons/cannon-intro-body-flip-nol-v1392.png',
  './assets/weapons/cannon-intro-wheel-nol-v1392.png',
  './assets/weapons/goldpaw-90-v1385.webp',
  './assets/weapons/kingpunch-ingame-idle-v2118.webp',
  './assets/weapons/kingpunch-ingame-display-v2118.webp',
  './assets/weapons/kingpunch-stone-jab.webp',
  './assets/weapons/kingpunch-stone-straight.webp',
  './assets/weapons/kingpunch-stone-upper.webp',
  './assets/weapons/kingfist-jab-clay-v1739.webp',
  './assets/weapons/kingfist-jab-mirror-clay-v1739.webp',
  './assets/weapons/kingfist-straight-clay-v1739.webp',
  './assets/weapons/kingfist-upper-clay-v1739.webp',
  './assets/weapons/goldhammer.png',
  './assets/weapons/goldhammer-0.png',
  './assets/weapons/goldhammer-90.png',
  './assets/weapons/alipunch-jab.png',
  './assets/weapons/alipunch-straight.png',
  './assets/weapons/alipunch-upper.png',
  './assets/costume/char-blue_bears-detail.png',
  './assets/costume/char-red_wings-detail.png',
  './assets/costume/char-mount_stars-detail.png',
  './assets/costume/char-sun_giants-detail.png',
  './assets/costume/char-cloud_cups-detail.png',
  './assets/costume/emblem-blue_bears.png',
  './assets/costume/emblem-red_wings.png',
  './assets/costume/emblem-mount_stars.png',
  './assets/costume/emblem-sun_giants.png',
  './assets/costume/emblem-cloud_cups.png',
  './assets/costume/emblem-cap-blue_bears.png',
  './assets/costume/emblem-cap-red_wings.png',
  './assets/costume/emblem-cap-mount_stars.png',
  './assets/costume/emblem-cap-sun_giants.png',
  './assets/costume/emblem-cap-cloud_cups.png',
  './assets/costume2/card-blue_bears.jpg',
  './assets/costume2/card-red_wings.jpg',
  './assets/costume2/card-mount_stars.jpg',
  './assets/costume2/card-sun_giants.jpg',
  './assets/costume2/card-cloud_cups.jpg',
  './assets/costume2/bg-cabin.jpg',
  './assets/costume2/sign.png',
  './assets/costume2/tab-frame.png',
  './assets/costume2/tab-green.png',
  './assets/costume2/tab-blue.png',
  './assets/costume2/tab-green-press.png',
  './assets/costume2/tab-blue-press.png',
  './assets/contact/bar.png',
  './assets/contact/btn.png',
  './assets/contact/field.png',
  './assets/contact/frame.png',
  './assets/contact/frame-top.png',
  './assets/contact/frame-filled.png',
  './assets/contact/leaf-bl.png',
  './assets/contact/leaf-br.png',
  './assets/contact/leaf.png',
  './assets/contact/plane.png',
  './assets/contact/trail.png',
  './assets/settings2/card.png',
  './assets/settings2/head.png',
  './assets/settings2/ic-contact.png',
  './assets/settings2/ic-globe.png',
  './assets/settings2/ic-guide.png',
  './assets/settings2/ic-music.png',
  './assets/settings2/ic-noad.png',
  './assets/settings2/ic-shield.png',
  './assets/settings2/ic-sound.png',
  './assets/settings2/ic-trash.png',
  './assets/settings2/ic-vib.png',
  './assets/settings2/ic-contact-2x.png',
  './assets/settings2/ic-globe-2x.png',
  './assets/settings2/ic-guide-2x.png',
  './assets/settings2/ic-music-2x.png',
  './assets/settings2/ic-noad-2x.png',
  './assets/settings2/ic-shield-2x.png',
  './assets/settings2/ic-sound-2x.png',
  './assets/settings2/ic-trash-2x.png',
  './assets/settings2/ic-vib-2x.png',
  './assets/settings2/plank-A-v1526.png',
  './assets/settings2/plank.png',
  './assets/settings2/slot-arrow.png',
  './assets/settings2/slot-drop.png',
  './assets/settings2/tog-off.png',
  './assets/settings2/tog-on.png',
  './assets/settings2/wood.png',
  './assets/mailbox/back.png',
  './assets/mailbox/bg.jpg',
  './assets/mailbox/btn-blue.png',
  './assets/mailbox/btn-green.png',
  './assets/mailbox/btn-red.png',
  './assets/mailbox/card.png',
  './assets/mailbox/env-blue.png',
  './assets/mailbox/env-heart.png',
  './assets/mailbox/env-pink.png',
  './assets/mailbox/env-read.png',
  './assets/mailbox/env-red.png',
  './assets/mailbox/env-yellow.png',
  './assets/mailbox/frame-bare.png',
  './assets/mailbox/ic-check.png',
  './assets/mailbox/ic-mail.png',
  './assets/mailbox/plank.png',
  './assets/mailbox/rw-coin.png',
  './assets/mailbox/rw-gift.png',
  './assets/mailbox/rw-heart.png',
  './assets/mailbox/rw-ticket.png',
  './assets/photo2/card-blue.png',
  './assets/photo2/card-gold.png',
  './assets/photo2/coll-bg.jpg',
  './assets/photo2/coll-card.png',
  './assets/photo2/emb-blue_bears.png',
  './assets/photo2/emb-cloud_cups.png',
  './assets/photo2/emb-mount_stars.png',
  './assets/photo2/emb-red_wings.png',
  './assets/photo2/emb-sun_giants.png',
  './assets/photo2/frame.png',
  './assets/photo2/stand.png',
  './assets/skin2/arrow-l.png',
  './assets/skin2/arrow-r.png',
  './assets/skin2/bg-skill.jpg',
  './assets/skin2/bg-weapon.jpg',
  './assets/skin2/ic-active.png',
  './assets/skin2/ic-passive.png',
  './assets/skin2/rt-cream.png',
  './assets/skin2/rt-panel.png',
  './assets/skin2/rt-plank.png',
  './assets/skin2/rt-slot.png',
  './assets/skin2/sk-cell.png',
  './assets/skin2/sk-next.png',
  './assets/skin2/sk-plank.png',
  './assets/skin2/sk-plus.png',
  './assets/skin2/sk-pnum.png',
  './assets/skin2/sk-prev.png',
  './assets/skin2/sk-restore.png',
  './assets/skin2/w-cardframe.png',
  './assets/costume2/box-frame-s.png',
  './assets/costume2/box-frame-w.png',
  './assets/costume2/leather-w.png',
  './assets/costume2/parchment.png',
  './assets/costume2/leaf-a.png',
  './assets/costume2/leaf-b.png',
  './assets/costume/logo.png',
  './assets/costume/bg-stadium.jpg',
  './assets/costume/clock.png',
  './assets/costume/trophy.png',
  './assets/skills/freeze.png',
  './assets/skills/gold-double-v2.png',
  './assets/skills/targeting.png',
  './assets/skills/carpet_bombing.png',
  './assets/skills/ai.png',
  './assets/skills/shield.png',
  './assets/skills/fever_time.png',
  './assets/skills/active_skill.png',
  './assets/skills/passive_skill.png',
  './assets/skills/restore.png',
  './assets/photo/background.jpg',
  './assets/photo/collection-grid.jpg',
  './assets/photo/pedestal_blue.png',
  './assets/photo/pedestal_gold.png',
  './assets/photo/collection-trophy.png',
  './assets/photo/collection-starbar.png',
  './assets/photo/characters/round_blue_bears-hd.webp',
  './assets/photo/characters/round_mount_stars-hd.webp',
  './assets/photo/characters/round_cloud_cups-hd.webp',
  './assets/photo/characters/sturdy_blue_bears-hd.webp',
  './assets/photo/characters/sturdy_mount_stars-hd.webp',
  './assets/photo/characters/sturdy_cloud_cups-hd.webp',
  './assets/photo/characters/sharp_blue_bears-hd.webp',
  './assets/photo/characters/sharp_mount_stars-hd.webp',
  './assets/photo/characters/sharp_cloud_cups-hd.webp',
  './assets/photo/characters/round_blue_bears.png',
  './assets/photo/characters/sturdy_blue_bears.png',
  './assets/photo/characters/sharp_blue_bears.png',
  './assets/photo/characters/round_red_wings.png',
  './assets/photo/characters/sturdy_red_wings.png',
  './assets/photo/characters/sharp_red_wings.png',
  './assets/photo/characters/round_mount_stars.png',
  './assets/photo/characters/sturdy_mount_stars.png',
  './assets/photo/characters/sharp_mount_stars.png',
  './assets/photo/characters/round_sun_giants.png',
  './assets/photo/characters/sturdy_sun_giants.png',
  './assets/photo/characters/sharp_sun_giants.png',
  './assets/photo/characters/round_cloud_cups.png',
  './assets/photo/characters/sturdy_cloud_cups.png',
  './assets/photo/characters/sharp_cloud_cups.png',
  './assets/costume/tshirt.png',
  './assets/shop/single-heart.png',
  './assets/shop/ad-icon.png',
  './assets/shop-ui-v1450/01-awning.webp',
  './assets/shop-ui-v1450/11-heart.webp',
  './assets/shop-ui-v1450/12-quantity-badge.webp',
  './assets/shop-ui-v1450/27-coins-three.webp',
  './assets/shop-ui-v1450/costume-icon.png',
  './assets/shop-ui-v1450/skill-icon.png',
  './assets/shop-ui-v1450/ticket-icon.webp',
  './assets/ui-approved-v1476/ad-icon.webp',
  './assets/inventory/ui-v1379/nameplate.webp',
  './assets/shop-ui-v1450/heart-jar-full.png',
  './assets/shop/mini-1.png',
  './assets/shop/mini-2.png',
  './assets/shop/mini-3.png',
  './assets/shop/mini-4.png',
  './assets/shop/mini-5.png',
  './assets/shop/mini-6.png',
  './assets/hippo/happy1.png',
  './assets/hippo/happy2.png',
  './assets/hippo/happy3.png',
  './assets/hippo/sad1.png',
  './assets/hippo/sad2.png',
  './assets/hippo/sad3.png',
  './assets/moles/mole2-rise1.png',
  './assets/moles/mole2-rise2.png',
  './assets/moles/mole2-rise3.png',
  './assets/moles/mole2-rise4.png',
  './assets/moles/mole2-rise5.png',
  './assets/moles/mole2-rise6.png',
  './assets/moles/mole2-hit1.png',
  './assets/moles/mole2-hit2.png',
  './assets/moles/mole2-hit3.png',
  './assets/moles/mole2-hit4.png',
  './assets/moles/mole2-hit5.png',
  './assets/moles/mole1.png',
  './assets/moles/mole-head1.png',
  './assets/moles/mole-peek1.png',
  './assets/moles/mole-head2.png',
  './assets/moles/mole-peek2.png',
  './assets/moles/mole-head3.png',
  './assets/moles/mole-peek3.png',
  './assets/moles/mole-head4.png',
  './assets/moles/mole-peek4.png',
  './assets/moles/mole-head5.png',
  './assets/moles/mole-peek5.png',
  './assets/moles/mole-head6.png',
  './assets/moles/mole-peek6.png',
  './assets/moles/mole-head7.png',
  './assets/moles/mole-peek7.png',
  './assets/moles/mole-head8.png',
  './assets/moles/mole-peek8.png',
  './assets/moles/mole9.png',
  './assets/moles/mole-head9.png',
  './assets/moles/mole-peek9.png',
  './assets/moles/mole10.png',
  './assets/moles/mole-head10.png',
  './assets/moles/mole-peek10.png',
  './assets/moles/mole11.png',
  './assets/moles/mole-head11.png',
  './assets/moles/mole-peek11.png',
  './assets/moles/mole12.png',
  './assets/moles/mole-head12.png',
  './assets/moles/mole-peek12.png',
  './assets/moles/mole13.png',
  './assets/moles/mole-head13.png',
  './assets/moles/mole-peek13.png',
  './assets/moles/mole14.png',
  './assets/moles/mole-head14.png',
  './assets/moles/mole-peek14.png',
  './assets/moles/mole15.png',
  './assets/moles/mole-head15.png',
  './assets/moles/mole-peek15.png',
  './assets/moles/lion1.png',
  './assets/moles/lion-head1.png',
  './assets/moles/lion-peek1.png',
  './assets/moles/lion2.png',
  './assets/moles/lion-head2.png',
  './assets/moles/lion-peek2.png',
  './assets/moles/lion3.png',
  './assets/moles/lion-head3.png',
  './assets/moles/lion-peek3.png',
  './assets/moles/lion4.png',
  './assets/moles/lion-head4.png',
  './assets/moles/lion-peek4.png',
  './assets/moles/lion5.png',
  './assets/moles/lion-head5.png',
  './assets/moles/lion-peek5.png',
  './assets/moles/lion6.png',
  './assets/moles/lion-head6.png',
  './assets/moles/lion-peek6.png',
  './assets/moles/rabbit1.png',
  './assets/moles/rabbit-head1.png',
  './assets/moles/rabbit-peek1.png',
  './assets/moles/rabbit2.png',
  './assets/moles/rabbit-head2.png',
  './assets/moles/rabbit-peek2.png',
  './assets/moles/rabbit3.png',
  './assets/moles/rabbit-head3.png',
  './assets/moles/rabbit-peek3.png',
  './assets/moles/rabbit4.png',
  './assets/moles/rabbit-head4.png',
  './assets/moles/rabbit-peek4.png',
  './assets/moles/rabbit5.png',
  './assets/moles/rabbit-head5.png',
  './assets/moles/rabbit-peek5.png',
  './assets/moles/rabbit6.png',
  './assets/moles/rabbit-head6.png',
  './assets/moles/rabbit-peek6.png',
  './assets/moles/hippo1.png',
  './assets/moles/hippo-head1.png',
  './assets/moles/hippo-peek1.png',
  './assets/moles/hippo2.png',
  './assets/moles/hippo-head2.png',
  './assets/moles/hippo-peek2.png',
  './assets/moles/hippo3.png',
  './assets/moles/hippo-head3.png',
  './assets/moles/hippo-peek3.png',
  './assets/moles/hippo4.png',
  './assets/moles/hippo-head4.png',
  './assets/moles/hippo-peek4.png',
  './assets/moles/hippo5.png',
  './assets/moles/hippo-head5.png',
  './assets/moles/hippo-peek5.png',
  './assets/moles/hippo6.png',
  './assets/moles/hippo-head6.png',
  './assets/moles/hippo-peek6.png',
  './assets/moles/tiger1.png',
  './assets/moles/tiger-head1.png',
  './assets/moles/tiger-peek1.png',
  './assets/moles/tiger2.png',
  './assets/moles/tiger-head2.png',
  './assets/moles/tiger-peek2.png',
  './assets/moles/tiger3.png',
  './assets/moles/tiger-head3.png',
  './assets/moles/tiger-peek3.png',
  './assets/moles/tiger4.png',
  './assets/moles/tiger-head4.png',
  './assets/moles/tiger-peek4.png',
  './assets/moles/tiger5.png',
  './assets/moles/tiger-head5.png',
  './assets/moles/tiger-peek5.png',
  './assets/moles/tiger6.png',
  './assets/moles/tiger-head6.png',
  './assets/moles/tiger-peek6.png',
  './assets/moles/mole2.png',
  './assets/moles/mole3.png',
  './assets/moles/mole4.png',
  './assets/moles/mole5.png',
  './assets/moles/mole6.png',
  './assets/moles/mole7.png',
  './assets/moles/mole8.png',
  './assets/moles/peek1.png',
  './assets/moles/peek2.png',
  './assets/moles/helmet.png',
  './assets/moles/hole.png',
  './assets/moles/hole-front.png',
  './assets/moles/hole-spring.png',
  './assets/moles/hole-front-spring.png',
  './assets/moles/hole-summer.png',
  './assets/moles/hole-front-summer.png',
  './assets/moles/hole-autumn.png',
  './assets/moles/hole-front-autumn.png',
  './assets/moles/hole-winter.png',
  './assets/moles/hole-front-winter.png',
  './assets/moles/hole-night.png',
  './assets/moles/hole-front-night.png',
  './assets/moles/shield.png',
  './assets/moles/rabbit.png',
  './assets/moles/rabbit-x.png',
  './assets/moles/tiger.png',
  './assets/moles/tiger-x.png',
  './assets/moles/hippo.png',
  './assets/moles/hippo-x.png',
  './assets/moles/lion.png',
  './assets/moles/lion-x.png',
  './assets/moles/dog.png',
  './assets/moles/dog-x.png',
  './assets/round-moles/mole1.png',
  './assets/round-moles/mole2.png',
  './assets/round-moles/mole3.png',
  './assets/round-moles/mole4.png',
  './assets/round-moles/mole5.png',
  './assets/round-moles/mole6.png',
  './audio/hammer-sfx-02.mp3',
  './audio/goldhammer-spin.mp3',
  './audio/goldhammer-sfx-01.mp3',
  './audio/goldhammer-sfx-02.mp3',
  './audio/goldhammer-sfx-04.mp3',
  './audio/goldhammer-sfx-06.mp3',
  './audio/goldhammer-sfx-10.mp3',
  './audio/goldhammer-sfx-12.mp3',
  './audio/goldhammer-sfx-15.mp3',
  './audio/goose-surprise.mp3',
  './audio/goose-idle-quack-v1579.mp3',
  './audio/goose-wings.mp3',
  './audio/mole-emerge.mp3',
  './audio/punch-jab.mp3',
  './audio/punch-straight.mp3',
  './audio/punch-upper.mp3',
  './audio/punch-hookL.mp3',
  './audio/punch-hookR.mp3',
  './audio/hit1.mp3',
  './audio/snake-sfx-v2266.mp3',
  './audio/mole-sfx-v2276.mp3',
  './audio/hit2.mp3',
  './audio/hit3.mp3',
  './audio/hit4.mp3',
  './audio/countdown-jump-mixkit.mp3',
  './audio/pang-cannon/countdown-go.mp3',
  './audio/pang-cannon/defeat.mp3',
  './audio/mole-countdown-go.mp3',
  './audio/ready-female-calm.mp3',
  './audio/ready-male-emphasis.mp3',
  './audio/bgm-home-1.mp3',
  './audio/bgm-home-2.mp3',
  './audio/bgm-home-3.mp3',
  './audio/bgm-home-4.mp3',
  './audio/bgm-home-5.mp3',
  './audio/bgm-home-6.mp3',
  './audio/bgm-home-7.mp3',
  './audio/bgm-home-8.mp3',
  './audio/bgm-home-9.mp3',
  './audio/rhythm-entry.mp3',
  './assets/home2/splash-art.webp',
  './audio/bgm-more.mp3',
  './audio/bgm-game-1.mp3',
  './audio/bgm-mole-catch-my-cartoon.mp3',
  './audio/bgm-mole-cartoon-music.mp3',
  './audio/bgm-mole-cartoon-funland.mp3',
  './js/levels.js',
  './js/progress.js',
  './js/rng.js',
  './js/combo-score.js',
  './js/grid-partition.js',
  './js/spawn-scheduler.js',
  './js/mole-sprites.js',
  './js/costume-teams.js',
  './js/skills.js',
  './js/photo-studio.js',
  './js/face-detect.js',
  './js/pop-elements.js',
  './js/hole-layer.js',
  './js/hit-fx.js',
  './js/lane-hammer.js',
  './js/lane-cannon.js',
  './js/lane-boxing.js',
  './js/weapon-pool.js',
  './js/lane-controls.js',
  './js/region-reveal.js',
  './js/hud.js',
  './js/sky.js',
  './js/screen-nav.js',
  './js/economy.js',
  './js/ads.js',
  './js/face-maker.js',
  './js/shop.js',
  './js/daily.js',
  './workshop-enhance.css',
  './js/workshop-enhance.js',
  './assets/workshop/enhance-clay-v1741/egg-first.png',
  './assets/workshop/enhance-clay-v1741/egg-growing.png',
  './assets/workshop/enhance-clay-v1741/egg-intact.png',
  './assets/workshop/enhance-clay-v1741/egg-separated.png',
  './assets/workshop/enhance-clay-v1741/front-gem.png',
  './assets/workshop/enhance-clay-v1741/pedestal-body.png',
  './assets/workshop/enhance-clay-v1741/pedestal-front.png',
  './assets/workshop/enhance-clay-v1741/radial-rays.png',
  './assets/workshop/enhance-clay-v1741/smoke-1.png',
  './assets/workshop/enhance-clay-v1741/smoke-2.png',
  './assets/workshop/enhance-clay-v1741/smoke-3.png',
  './assets/workshop/enhance-clay-v1741/smoke-4.png',
  './assets/workshop/enhance-clay-v1741/sparkle-1.png',
  './assets/workshop/enhance-clay-v1741/sparkle-2.png',
  './assets/workshop/enhance-clay-v1741/sparkle-3.png',
  './assets/workshop/enhance-clay-v1741/sparkle-4.png',
  './js/workshop.js',
  './js/quest.js',
  './js/rhythm.js',
  './js/rhythm-b-routes.js',
  './js/rhythm-b-flow.js',
  './js/rhythm-b-play.js',
  './assets/rhythm-b/character/hoverboard-v1260/run-strip.png',
  './assets/rhythm-b/character/hoverboard-v1260/frame-00.png',
  './assets/rhythm-b/character/hoverboard-v1260/frame-01.png',
  './js/rhythm-b.js',
  './assets/rhythm-b/skeleton-uniform.png',
  './assets/rhythm-b/upper-uniform-glow.png',
  './assets/rhythm-b/note-inner-line-0.png',
  './assets/rhythm-b/note-inner-line-1.png',
  './assets/rhythm-b/note-inner-line-2.png',
  './assets/rhythm-b/note-inner-line-3.png',
  './assets/rhythm-b/note-inner-line-4.png',
  './assets/rhythm-b/note-inner-line-5.png',
  './assets/rhythm-b/note-inner-line-6.png',
  './assets/rhythm-b/note-inner-line-7.png',
  './assets/rhythm-b/note-inner-line-8.png',
  './assets/rhythm-b/uniform-inner-line-0.png',
  './assets/rhythm-b/uniform-inner-line-1.png',
  './assets/rhythm-b/uniform-inner-line-2.png',
  './assets/rhythm-b/uniform-inner-line-3.png',
  './assets/rhythm-b/uniform-inner-line-4.png',
  './assets/rhythm-b/uniform-inner-line-5.png',
  './assets/rhythm-b/uniform-inner-line-6.png',
  './assets/rhythm-b/uniform-inner-line-7.png',
  './assets/rhythm-b/uniform-inner-line-8.png',
  './assets/rhythm-b/circuit-user.png',
  './assets/rhythm-b/circuit-thin.svg',
  './assets/rhythm-b/circuit-rim.svg',
  './assets/rhythm-b/combo-background-mask.svg',
  './assets/rhythm-b/mini-user.png',
  './assets/rhythm-b/pause-options.png',
  './js/score-screen.js',
  './js/settings-screen.js',
  './js/inventory-screen.js',
  './js/mailbox.js',
  './js/mailbox-daily.js',
  './js/contact.js',
  './js/fever-field.js',
  './js/shape-transition.js',
  './js/golden-rewards.js',
  './js/guide-actors.js',
  './js/game-guide.js',
  './js/mole-tutorial.js',
  './js/game-coach.js',
  './js/info-pages.js',
  './assets/cyber-v2296/tut-hand.webp',
  './game-guide.css',
  './assets/neon-snake-hud-v1/star.webp',
  './assets/neon-snake-hud-v1/mole-captain.webp',
  './assets/neon-snake-hud-v1/mole-captain-blink.webp',
  './assets/neon-snake-hud-v1/flame-outer.webp',
  './assets/neon-snake-hud-v1/flame-inner.webp',
  './assets/result/neon-snake-record-result.webp',
  './neon-snake.css',
  './assets/neon-snake-stone-fists-captain-v3.json',
  './assets/neon-snake-lead-hat-captain-v3.json',
  './assets/fx-v1/impact-burst.webp',
  './assets/fx-v1/light-pillar.webp',
  './assets/fx-v1/lightning-arc.webp',
  './assets/fx-v1/fire-trail.webp',
  './assets/neon-snake-fireball-v1/ore.webp',
  './assets/neon-snake-fist-roll-v1/strip.webp',
  './assets/neon-snake-pad-v1/skill-shield.webp',
  './assets/neon-snake-pad-v1/skill-targeting.webp',
  './assets/neon-snake-pad-v1/skill-ai.webp',
  './assets/neon-snake-rock-v1/stage-0.webp',
  './assets/neon-snake-rock-v1/stage-1.webp',
  './assets/neon-snake-rock-v1/stage-2.webp',
  './assets/neon-snake-rock-v1/stage-3.webp',
  './assets/neon-snake-rock-v1/stage-4.webp',  './js/neon-snake-core.js',
  './js/neon-snake-input.js',
  './js/neon-snake-store.js',
  './js/neon-snake-skill-fx.js',
  './js/neon-snake-renderer.js',
  './js/neon-snake.js',
  './js/install-guide.js',
  './pang-cannon.css',
  './audio/pang-cannon/kraken-roar-fade-v1973g.mp3',
  './assets/pang-cannon/alerts/tactic-blue.webp',
  './assets/pang-cannon/alerts/boss-red.webp',
  './assets/pang-cannon/alerts/all-clear-ice.webp',
  './assets/pang-cannon/results/torch-out.webp',
  './assets/pang-cannon/results/cracked-ice.webp',
  './assets/pang-cannon/results/closed-gate.webp',
  './assets/pang-cannon/results/breached-wall.webp',
  './assets/pang-cannon/results/hourglass.webp',
  './js/pang-cannon-themes.js',
  './js/pang-cannon-config.js',
  './js/pang-cannon-physics.js',
  './js/pang-cannon-arena.js',
  './js/pang-cannon-fleet.js',
  './js/pang-cannon-flight.js',
  './assets/pang-cannon/projectiles-v1756/bomb.glb',
  './assets/pang-cannon/projectiles-v1756/rocket.glb',
  './assets/pang-cannon/projectiles-v1756/dynamite.glb',
  './assets/pang-cannon/projectiles-v1756/spiked-ball.glb',
  './assets/pang-cannon/projectiles-v1756/gold-capsule.glb',
  './assets/pang-cannon/hd-v2285/tongdak-hd.glb',
  './assets/pang-cannon/food-v2284/gimbap.glb',
  './js/pang-cannon-core.js',
  './js/pang-cannon-store.js',
  './js/pang-cannon-beach.js',
  './js/pang-cannon-view-math.js',
  './js/pang-cannon-shapes.js',
  './js/pang-cannon-controls.js',
  './js/pang-cannon-rock.js',
  './js/pang-cannon-environment.js',
  './js/pang-cannon-scene-fx.js',
  './js/pang-cannon-background-moles.js',
  './assets/pang-cannon/hd-v2285/boat-far.glb',
  './assets/pang-cannon/hd-v2285/boat-lite.glb',
  './assets/pang-cannon/hd-v2285/cannon-atlas.webp',
  './assets/pang-cannon/hd-v2285/cannon-hd.glb',
  './assets/pang-cannon/hd-v2285/floor-level-v2292.webp',
  './assets/pang-cannon/hd-v2285/shadow-boat.webp',
  './assets/pang-cannon/hd-v2285/shadow-cannon-v2307.webp',
  './assets/pang-cannon/hd-v2285/shadow-wall.webp',
  './assets/pang-cannon/hd-v2285/flow-air.webp',
  './assets/pang-cannon/hd-v2285/flow-ground.webp',
  './assets/pang-cannon/hd-v2285/frags.webp',
  './assets/pang-cannon/hd-v2285/rim-1.webp',
  './assets/pang-cannon/hd-v2285/rim-2.webp',
  './assets/pang-cannon/hd-v2285/rim-3.webp',
  './assets/pang-cannon/hd-v2285/wall-hd-v2306.webp',
  './assets/pang-cannon/cannonball-v1763c.glb',
  './assets/shop-models-v1509/cannon-v1-clean-v1509.glb',
  './js/pang-cannon-throw.js',
  './js/pang-cannon-renderer.js',
  './js/pang-cannon-shield.js',
  './js/pang-cannon-boom.js',
  './js/pang-cannon.js',
  './assets/home3d/pang-cannon-sign.glb',
  './assets/home3d/neon-snake-cabinet.glb',
  './js/game.js',
  './assets/workshop/clarity-v1434/panel.png',
  './assets/workshop/clarity-v1434/stage.png',
  './assets/workshop/tone-v1684/sky-architecture.webp',
  './assets/quest/fx-cloud-v1556.webp',
  './assets/workshop/tone-v1684/notice-frame.svg',
  './assets/workshop/tone-v1684/unified-stage.webp',
  './assets/workshop/tone-v1684/unified-panel.webp',
  './assets/workshop/tone-v1684/unified-sign.webp',
  './assets/workshop/tone-v1684/unified-card.webp',
];

// V1333 C: 662개 파일을 addAll 로 한꺼번에 요청하면 폰 크롬이 동시 요청 한도를 넘겨(ERR_INSUFFICIENT_RESOURCES)
// 그 순간 화면의 다른 그림 요청까지 실패 → 시작·X·재화 아이콘이 깨진 그림으로 뜸. 6개씩 나눠 차례로 받는다.
// Activate quickly. The page owns durable per-file preparation and its start gate.
// A large/offline asset must never hold service-worker installation open.
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

// V1822 C 사용자: 새 버전마다 저장해 둔 그림까지 다 지워서, 처음 열 때 그림을 새로 받다 깨지는 일이 반복됨
// → 지우기 전에 예전 저장본의 그림(png·jpg·webp·svg·glb 등)은 새 저장본으로 옮겨 둠(코드·모양 파일은 옮기지 않음)
// V2127 C 사용자: 업데이트 직후 fps 20대 — 옮기기 수백 개를 activate 안에서 한꺼번에 해서, 끝날 때까지 모든 파일 요청이 멈추고 휴대폰이 바빴음
// → activate 는 바로 끝내고, 옮기기는 뒤에서 20개씩 쉬어 가며(그동안 옛 저장본 그림도 그대로 쓰임)
let migrating = null, migrated = false;
function migrateOldCaches() {
  if (migrated) return Promise.resolve();
  if (migrating) return migrating;
  migrating = (async () => {
    const keys = await caches.keys(), next = await caches.open(CACHE);
    for (const k of keys) {
      if (k === CACHE) continue;
      try {
        const old = await caches.open(k), reqs = await old.keys();
        for (let i = 0; i < reqs.length; i++) {
          const r = reqs[i];
          if (/\.(png|jpe?g|webp|gif|svg|glb|mp3|ogg|woff2?)(?:$|\?)/i.test(r.url) && !(await next.match(r))) {
            const res = await old.match(r);
            if (res) await next.put(r, res);
          }
          if (i % 20 === 19) await new Promise((f) => setTimeout(f, 150));
        }
      } catch (_) {}
      await caches.delete(k);
    }
    migrated = true;
  })().finally(() => { migrating = null; });
  return migrating;
}
self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
  migrateOldCaches().catch(() => {});
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.headers.has('range')) return; /* V2103 C: 로딩 하늘 영상(부분 요청)은 서비스워커를 거치지 않고 바로 받음 — 아이폰 영상 재생 */
  if (!migrated) e.waitUntil(migrateOldCaches().catch(() => {})); /* V2127 C: 뒤에서 옮기는 중 서비스워커가 잠들어 멈추지 않게 */

  // Images are immutable or versioned assets in this game. Return the local copy
  // immediately when available; waiting for the network made cached icons appear late.
  if (e.request.destination === 'image' || e.request.headers.get('X-Mole-Asset-Preparation') === '1' || /\.(png|jpe?g|webp|gif|svg)(?:$|\?)/i.test(e.request.url)) {
    e.respondWith((async () => {
      const cached = await caches.match(e.request, { ignoreSearch: true });
      if (cached) return cached;
      // The foreground queue watches byte progress and retries stalled transfers.
      // Do not abort a slow but healthy image response after a fixed duration.
      // V1734 C: 같은 이름으로 그림을 바꾸면(클레이 재화) 브라우저 HTTP 캐시가 옛 그림을 다시 넣음 → 새 버전에서 처음 받을 때는 서버에 바뀌었는지 확인(no-cache). 받은 뒤엔 이 캐시에서 바로 씀
      // V1822 C 사용자: 새 버전 직후(저장본 빔) 그림 받기가 한 번 실패하면 깨진 그림으로 남았음 → 잠깐 뒤 두 번까지 다시 받음
      let response;
      for (let attempt = 0; ; attempt++) {
        try { response = await fetch(new Request(e.request, { cache: 'no-cache' })); if (response.ok || attempt >= 2) break; }
        catch (err) { if (attempt >= 2) throw err; }
        await new Promise((r) => setTimeout(r, attempt ? 1200 : 400));
      }
      if (response && response.ok && (response.type === 'basic' || response.type === 'cors')) {
        const copy = response.clone();
        e.waitUntil(caches.open(CACHE).then((cache) => cache.put(e.request, copy)).catch(() => {}));
      }
      return response;
    })());
    return;
  }

  // 네트워크 우선: 온라인이면 항상 최신본을 바로 받는다(캐시는 오프라인 폴백용으로만 갱신).
  // 예전엔 stale-while-revalidate(캐시본 먼저)라 "항상 한 번 밀려서 반영"됐음 — 사용자가
  // 폰에서 대기가 길다고 느껴 네트워크 우선으로 변경.
  e.respondWith((async () => {
    try {
      // js/css 는 no-cache(브라우저 HTTP 캐시 건너뛰고 서버 재검증) — 배포 직후 index.html 만
      // 새로 오고 js 하나가 캐시본이라 i18n 키가 날것으로 뜨는 "반쪽 갱신" 방지. navigate 등은 평소대로.
      // navigate(첫 화면 index.html)도 no-cache(v739) — GitHub Pages 가 index.html 을 max-age=600 으로 줘서, 설치 앱
      // (start_url=index.html, 브라우저 탭 /mole/ 과 캐시 키가 다름)이 최대 10분간 옛 첫 화면을 쓰며 새 배포를 못 알아챘음.
      const revalidate = e.request.mode === 'navigate' || e.request.destination === 'script' || e.request.destination === 'style';
      // 첫 화면(navigate)은 주소에 매번 다른 꼬리표를 붙여 GitHub Pages CDN 의 서버별 옛 복사본(최대 10분)을 건너뛰고
      // 원본에서 받는다(v740) — 연속 배포 직후 앱 버전이 새 것↔예전 것으로 왔다 갔다 하던 문제.
      let req = e.request;
      if (e.request.mode === 'navigate') {
        const u = new URL(e.request.url); u.searchParams.set('_fresh', Date.now());
        req = new Request(u.toString(), { credentials: 'same-origin' });
      }
      // Keep UI images alive on slow mobile links. The 5s bound remains on
      // navigation/script/style requests so app startup can still fall back.
      const controller = new AbortController();
      const visual = e.request.destination === 'image' || /\.(?:png|jpe?g|webp|gif|svg|glb)(?:$|\?)/i.test(e.request.url);
      const timeout = revalidate || !visual ? setTimeout(() => controller.abort(), 5000) : null;
      let res;
      try {
        const fetchRequest = new Request(req, { signal: controller.signal });
        res = await fetch(fetchRequest, revalidate ? { cache: 'no-store' } : undefined);
      } finally {
        if (timeout) clearTimeout(timeout);
      }
      if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    } catch (err) {
      const cached = await caches.match(e.request, { ignoreSearch: true });
      if (cached) return cached;
      // V1333 C: 순간 네트워크 실패(동시 요청 한도 등)로 그림이 깨진 채 남지 않게 0.4초 뒤 한 번 더 받아 본다
      // 오프라인 + 캐시에 없음. undefined 를 반환하면 브라우저가 "인터넷 연결 없음" 페이지를 띄우므로 금지.
      // V1820 C 사용자: 새 버전 직후(저장본 비어 있음) 버튼 모양 css 가 5초를 넘기면 빠진 채로 떠서 몇 달 전 버튼이 보였음 → 코드·모양 파일은 포기하지 말고 끝까지 받음
      if (e.request.destination === 'style' || e.request.destination === 'script') {
        try { return await fetch(e.request, { cache: 'no-store' }); } catch (_) { return Response.error(); }
      }
      if (e.request.mode === 'navigate') {
        const fallback = (await caches.match('./index.html')) || (await caches.match('./'));
        if (fallback) return fallback;
        // V1698 C: 새 버전 직후엔 저장본이 비어 있음 → 5초 넘겨도 포기하지 말고 끝까지 받아 첫 화면을 띄움(ERR_FAILED 방지)
        try { return await fetch(e.request, { cache: 'no-store' }); } catch (_) { return Response.error(); }
      }
      return Response.error();
    }
  })());
});


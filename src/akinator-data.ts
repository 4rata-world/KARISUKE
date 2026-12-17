// アーティストあてゲーム: 質問と、最初から入っているアーティストのデータ
// ※ データは、おおよその情報です。間違いがあっても、遊びながら（教えてもらいながら）直っていきます
// ※ 新しいアーティストは、下の SEED_TEXT に1行足すだけで増やせます

export interface Question {
  id: string;
  text: string;
}

export const QUESTIONS: Question[] = [
  // ---- 人・グループ ----
  { id: 'solo', text: '1人で活動していますか？（グループ・バンド・ユニットではなく）' },
  { id: 'duo', text: '2人組ですか？' },
  { id: 'band', text: '楽器を演奏する「バンド」ですか？' },
  { id: 'male', text: '男性ですか？（グループなら、メンバー全員が男性）' },
  { id: 'female', text: '女性ですか？（グループなら、メンバー全員が女性）' },
  { id: 'vf', text: 'メインのボーカルは女性ですか？' },
  { id: 'vm', text: 'メインのボーカルは男性ですか？' },
  // ---- 国・地域 ----
  { id: 'jp', text: '日本のアーティストですか？' },
  { id: 'kr', text: '韓国のアーティストですか？' },
  { id: 'us', text: 'アメリカのアーティストですか？' },
  { id: 'uk', text: 'イギリスのアーティストですか？' },
  { id: 'ca', text: 'カナダのアーティストですか？' },
  { id: 'au', text: 'オーストラリアのアーティストですか？' },
  { id: 'eu', text: 'ヨーロッパ（イギリス以外）のアーティストですか？' },
  { id: 'latin', text: 'ラテン・スペイン語圏のアーティストですか？' },
  { id: 'cn', text: '中国・台湾・香港のアーティストですか？' },
  { id: 'en', text: '英語の曲が中心ですか？' },
  // ---- デビューの時期 ----
  { id: 'm3', text: 'メンバーは3人以上ですか？（グループの場合）' },
  { id: 'm5', text: 'メンバーは5人以上ですか？（グループの場合）' },
  { id: 'm8', text: 'メンバーは8人以上いる大人数のグループですか？' },
  { id: 'd2023', text: 'デビューは2023年以降ですか？' },
  { id: 'd2018', text: 'デビューは2018年以降ですか？' },
  { id: 'd2015', text: 'デビューは2015年以降ですか？' },
  { id: 'd2012', text: 'デビューは2012年以降ですか？' },
  { id: 'd2010', text: 'デビューは2010年以降ですか？' },
  { id: 'd2008', text: 'デビューは2008年以降ですか？' },
  { id: 'd2005', text: 'デビューは2005年以降ですか？' },
  { id: 'd2003', text: 'デビューは2003年以降ですか？' },
  { id: 'd2000', text: 'デビューは2000年以降ですか？' },
  { id: 'd1995', text: 'デビューは1995年以降ですか？' },
  { id: 'd1990', text: 'デビューは1989年以前ですか？' },
  { id: 'd1985', text: 'デビューは1985年以降ですか？' },
  { id: 'd1980', text: 'デビューは1979年以前ですか？' },
  { id: 'd1970', text: 'デビューは1969年以前ですか？（昭和の中ごろ以前）' },
  { id: 'ended', text: '解散・引退・活動休止している（または亡くなっている）アーティストですか？' },
  // ---- ジャンル ----
  { id: 'rock', text: 'ロック（バンドサウンド）のイメージがありますか？' },
  { id: 'pop', text: 'ポップスのイメージがありますか？' },
  { id: 'hiphop', text: 'ラップ・ヒップホップを歌いますか？' },
  { id: 'rnb', text: 'R&B・ソウルのイメージがありますか？' },
  { id: 'electronic', text: 'エレクトロ・ダンスミュージックのイメージがありますか？' },
  { id: 'metal', text: 'メタルやハードロックですか？' },
  { id: 'punk', text: 'パンク・ラウドロックのイメージがありますか？' },
  { id: 'indie', text: 'インディー・オルタナティブなイメージがありますか？' },
  { id: 'jazz', text: 'ジャズやブルースのイメージがありますか？' },
  { id: 'folk', text: 'フォーク・アコースティックなイメージがありますか？' },
  { id: 'reggae', text: 'レゲエ・スカのイメージがありますか？' },
  { id: 'country', text: 'カントリーのイメージがありますか？' },
  { id: 'citypop', text: 'シティポップや、80年代の歌謡曲のイメージがありますか？' },
  { id: 'enka', text: '演歌・歌謡曲を歌いますか？' },
  { id: 'ballad', text: 'バラードのイメージが強いですか？' },
  { id: 'dance', text: 'ダンスパフォーマンスが特徴ですか？' },
  // ---- ジャンルの特徴・所属 ----
  { id: 'idol', text: 'アイドルグループですか？' },
  { id: 'johnnys', text: '旧ジャニーズ（STARTO ENTERTAINMENT）所属ですか？' },
  { id: 'ldh', text: 'EXILE系（LDH所属）ですか？' },
  { id: 'akimoto', text: '秋元康さんプロデュースのグループ（AKB48・坂道系など）ですか？' },
  { id: 'vk', text: 'ヴィジュアル系ですか？' },
  // ---- そのほかの特徴 ----
  { id: 'anime', text: 'アニメの主題歌を歌ったことがありますか？' },
  { id: 'net', text: 'インターネット（ボカロ・歌い手・動画サイトなど）から人気が出ましたか？' },
  { id: 'sw', text: '自分たちで作詞作曲をしていますか？' },
  { id: 'seiyuu', text: '声優としても活動していますか？' },
  { id: 'actor', text: '俳優・タレントとしても有名ですか？' },
  { id: 'faceless', text: '顔を出さずに活動している（覆面・イラスト・バーチャルなど）時期がありますか？' },
  { id: 'global', text: '世界的に大ヒットした曲がある、グローバルスターですか？' },
];

export const TAGS = [
  'rock', 'pop', 'hiphop', 'rnb', 'electronic', 'idol', 'anime', 'net', 'sw', 'metal', 'duo', 'band',
  'jazz', 'folk', 'reggae', 'country', 'punk', 'indie', 'citypop', 'enka', 'vk', 'seiyuu', 'actor',
  'ended', 'johnnys', 'ldh', 'akimoto', 'faceless', 'ballad', 'dance', 'global',
];

// 1行 = 1アーティスト
// 名前 | 別の呼び方（/ 区切り） | ソロなら1 | 性別（m=男性のみ, f=女性のみ, x=それ以外・混合） | 国 | デビュー年 | タグ | メンバー数（グループだけ。省略できます）
// 国: jp kr us uk ca au eu(ヨーロッパ) latin cn ot(その他)
// タグ: ジャンル rock pop hiphop rnb electronic metal punk indie jazz folk reggae country citypop enka ballad dance
//       特徴   idol anime net(ネット出身) sw(自分たちで作詞作曲) duo band vk seiyuu actor ended(解散・引退・故人)
//              johnnys ldh akimoto faceless global
//       ボーカル vf(メインは女性) vm(メインは男性) ※混合グループのときだけ。ほかは、性別から決まります
//       英語中心 en ※アメリカ・イギリス・カナダ・オーストラリアは、自動で英語中心になります
export const SEED_TEXT = `
# ================= 日本: ポップス・ソロ =================
米津玄師|よねづけんし/Kenshi Yonezu/ハチ|1|m|jp|2012|pop,rock,anime,net,sw,global
Ado|アド|1|f|jp|2020|pop,rock,anime,net,faceless,global
優里|ゆうり|1|m|jp|2020|pop,net,sw,ballad
Vaundy|バウンディ|1|m|jp|2019|pop,rock,sw
星野源|ほしのげん|1|m|jp|2010|pop,sw,actor
あいみょん|Aimyon|1|f|jp|2016|pop,rock,folk,sw
宇多田ヒカル|うただひかる|1|f|jp|1998|pop,rnb,sw,global
椎名林檎|しいなりんご|1|f|jp|1998|rock,pop,sw
藤井風|ふじいかぜ|1|m|jp|2020|pop,rnb,sw
imase|イマセ|1|m|jp|2022|pop,net,sw
Tuki.|ツキ|1|f|jp|2021|pop,net
LiSA|リサ|1|f|jp|2011|pop,rock,anime
Aimer|エメ|1|f|jp|2011|pop,anime,ballad
ReoNa|レオナ|1|f|jp|2018|pop,anime
miwa|ミワ|1|f|jp|2010|pop,rock,sw
家入レオ|いえいりれお|1|f|jp|2012|pop,rock,sw
絢香|あやか|1|f|jp|2006|pop,ballad,sw
西野カナ|にしのかな|1|f|jp|2008|pop,ballad
大塚愛|おおつかあい|1|f|jp|2003|pop,sw
倖田來未|こうだくみ|1|f|jp|2000|pop,rnb,dance
浜崎あゆみ|はまさきあゆみ|1|f|jp|1998|pop,sw
安室奈美恵|あむろなみえ|1|f|jp|1992|pop,rnb,dance,ended
MISIA|ミーシャ|1|f|jp|1998|rnb,ballad
中島美嘉|なかしまみか|1|f|jp|2001|pop,ballad,actor
一青窈|ひとともよう|1|f|jp|2002|pop,ballad,sw
手嶌葵|てしまあおい|1|f|jp|2006|folk,ballad,anime
きゃりーぱみゅぱみゅ|きゃりー|1|f|jp|2011|pop,electronic,dance
水樹奈々|みずきなな|1|f|jp|2000|pop,anime,seiyuu
平井堅|ひらいけん|1|m|jp|1995|pop,rnb,ballad
三浦大知|みうらだいち|1|m|jp|2005|pop,rnb,dance
菅田将暉|すだまさき|1|m|jp|2017|pop,actor
瑛人|えいと|1|m|jp|2019|pop,sw,net
Tani Yuuki|タニユウキ|1|m|jp|2020|pop,sw
Nissy|ニッシー|1|m|jp|2014|pop,rnb,dance
SKY-HI|スカイハイ|1|m|jp|2012|hiphop,pop,sw
星街すいせい|ほしまちすいせい|1|f|jp|2020|pop,net,faceless
初音ミク|はつねみく/Hatsune Miku|1|f|jp|2007|electronic,pop,net,faceless,global
Eve|イブ|1|m|jp|2019|rock,pop,anime,net,sw,faceless
# ================= 日本: ベテラン・シンガー =================
中島みゆき|なかじまみゆき|1|f|jp|1975|pop,folk,sw
松任谷由実|ユーミン/荒井由実|1|f|jp|1972|pop,citypop,sw
山下達郎|やましたたつろう|1|m|jp|1975|pop,citypop,sw
竹内まりや|たけうちまりや|1|f|jp|1978|citypop,pop,sw
杏里|あんり|1|f|jp|1978|citypop,pop
松原みき|まつばらみき|1|f|jp|1979|citypop,pop,ended
福山雅治|ふくやままさはる|1|m|jp|1990|pop,sw,actor
桑田佳祐|くわたけいすけ|1|m|jp|1987|rock,pop,sw
玉置浩二|たまきこうじ|1|m|jp|1982|pop,ballad,sw
小田和正|おだかずまさ|1|m|jp|1969|pop,ballad,sw
さだまさし|さだまさし|1|m|jp|1973|folk,ballad,sw
長渕剛|ながぶちつよし|1|m|jp|1978|folk,rock,sw,actor
吉田拓郎|よしだたくろう|1|m|jp|1970|folk,sw
井上陽水|いのうえようすい|1|m|jp|1969|folk,pop,sw
矢沢永吉|やざわえいきち|1|m|jp|1975|rock,sw
小沢健二|おざわけんじ|1|m|jp|1993|pop,sw
久保田利伸|くぼたとしのぶ|1|m|jp|1986|rnb,pop,sw
布袋寅泰|ほていともやす|1|m|jp|1988|rock,sw
HYDE|ハイド|1|m|jp|2001|rock,sw
松田聖子|まつだせいこ|1|f|jp|1980|pop
中森明菜|なかもりあきな|1|f|jp|1982|pop
山口百恵|やまぐちももえ|1|f|jp|1973|pop,ended
坂本九|さかもときゅう|1|m|jp|1958|pop,ended,global
坂本龍一|さかもとりゅういち|1|m|jp|1978|electronic,sw,ended,actor
# ================= 日本: 演歌・歌謡曲 =================
氷川きよし|ひかわきよし|1|m|jp|2000|enka
石川さゆり|いしかわさゆり|1|f|jp|1973|enka
坂本冬美|さかもとふゆみ|1|f|jp|1987|enka
天童よしみ|てんどうよしみ|1|f|jp|1964|enka
五木ひろし|いつきひろし|1|m|jp|1964|enka
北島三郎|きたじまさぶろう|1|m|jp|1962|enka
八代亜紀|やしろあき|1|f|jp|1971|enka,jazz,ended
美空ひばり|みそらひばり|1|f|jp|1949|enka,ended,actor
# ================= 日本: バンド・ユニット =================
YOASOBI|ヨアソビ|0|x|jp|2019|pop,electronic,anime,net,sw,duo,vf,global
Official髭男dism|ヒゲダン/ひげだん|0|m|jp|2015|pop,rock,anime,sw,band|4
King Gnu|キングヌー|0|m|jp|2017|rock,pop,anime,sw,band|4
Mrs. GREEN APPLE|ミセス/ミセスグリーンアップル|0|m|jp|2015|pop,rock,sw,band|3
back number|バックナンバー|0|m|jp|2011|rock,pop,ballad,sw,band|3
Perfume|パフューム|0|f|jp|2005|pop,electronic,dance|3
ONE OK ROCK|ワンオク|0|m|jp|2005|rock,punk,sw,band,global|4
RADWIMPS|ラッドウィンプス|0|m|jp|2003|rock,anime,sw,band|3
サカナクション|Sakanaction|0|x|jp|2007|rock,electronic,sw,band,vm|5
Mr.Children|ミスチル|0|m|jp|1992|rock,pop,sw,band|4
サザンオールスターズ|サザン|0|x|jp|1978|rock,pop,sw,band,vm|6
B'z|ビーズ|0|m|jp|1988|rock,sw,duo
X JAPAN|エックスジャパン|0|m|jp|1989|rock,metal,sw,band,vk
GLAY|グレイ|0|m|jp|1994|rock,sw,band|4
L'Arc〜en〜Ciel|ラルク|0|m|jp|1994|rock,sw,band|4
スピッツ|Spitz|0|m|jp|1991|rock,sw,band|4
東京事変|とうきょうじへん|0|x|jp|2004|rock,jazz,sw,band,vf|5
UVERworld|ウーバーワールド|0|m|jp|2005|rock,sw,band|6
Superfly|スーパーフライ|0|f|jp|2007|rock,sw
ずっと真夜中でいいのに。|ずとまよ|0|x|jp|2018|rock,pop,net,sw,band,vf,faceless
ヨルシカ|Yorushika|0|x|jp|2017|rock,net,sw,duo,vf,faceless
SEKAI NO OWARI|セカオワ|0|x|jp|2010|pop,rock,sw,band,vm|4
いきものがかり|いきものがかり|0|x|jp|2006|pop,folk,sw,band,vf|3
コブクロ|Kobukuro|0|m|jp|2001|pop,folk,ballad,sw,duo
ゆず|YUZU|0|m|jp|1996|pop,folk,sw,duo
Creepy Nuts|クリーピーナッツ|0|m|jp|2013|hiphop,sw,duo
flumpool|フランプール|0|m|jp|2008|rock,pop,sw,band|4
[Alexandros]|アレキサンドロス|0|m|jp|2007|rock,sw,band|4
04 Limited Sazabys|フォーリミ|0|m|jp|2008|punk,rock,sw,band|4
KANA-BOON|カナブーン|0|m|jp|2013|rock,anime,sw,band|3
MAN WITH A MISSION|マンウィズ|0|m|jp|2010|rock,anime,band,faceless|5
WANIMA|ワニマ|0|m|jp|2014|punk,rock,sw,band|3
東京スカパラダイスオーケストラ|スカパラ|0|m|jp|1989|reggae,jazz,band|9
THE BLUE HEARTS|ブルーハーツ|0|m|jp|1987|punk,rock,band,ended|4
BUMP OF CHICKEN|バンプ|0|m|jp|2000|rock,sw,band|4
ASIAN KUNG-FU GENERATION|アジカン|0|m|jp|2003|rock,indie,anime,sw,band|4
ELLEGARDEN|エルレ|0|m|jp|2001|punk,rock,sw,band|4
BOØWY|ボウイ|0|m|jp|1982|rock,band,ended|4
DIR EN GREY|ディルアングレイ|0|m|jp|1997|metal,rock,vk,sw,band|5
the GazettE|ガゼット|0|m|jp|2002|metal,rock,vk,band|5
ゴールデンボンバー|金爆|0|m|jp|2004|pop,vk|4
Chilli Beans.|チリビーンズ|0|x|jp|2019|rock,indie,sw,band,vf|3
緑黄色社会|りょくしゃか|0|x|jp|2018|pop,rock,anime,sw,band,vf|4
Saucy Dog|サウシー|0|m|jp|2017|rock,sw,band|3
Novelbright|ノーベルブライト|0|m|jp|2019|rock,pop,band
マカロニえんぴつ|マカえん|0|m|jp|2016|rock,anime,sw,band|4
SUPER BEAVER|スーパービーバー|0|m|jp|2005|rock,sw,band|4
sumika|スミカ|0|m|jp|2015|pop,rock,anime,sw,band|4
SHISHAMO|シシャモ|0|f|jp|2013|rock,sw,band|3
YMO|イエローマジックオーケストラ|0|m|jp|1978|electronic,pop,ended,global|3
globe|グローブ|0|x|jp|1995|pop,electronic,dance,vf|3
TRF|ティーアールエフ|0|x|jp|1993|pop,electronic,dance,vm
RIP SLYME|リップスライム|0|m|jp|2001|hiphop,pop|5
Dragon Ash|ドラゴンアッシュ|0|m|jp|1997|rock,hiphop,band
m-flo|エムフロー|0|x|jp|1998|hiphop,rnb,electronic,vf
ケツメイシ|ケツメイシ|0|m|jp|2001|hiphop,pop|4
BAD HOP|バッドホップ|0|m|jp|2016|hiphop,ended|8
KREVA|クレバ|1|m|jp|2004|hiphop,sw
Awich|オーウィッチ|1|f|jp|2017|hiphop,sw
ちゃんみな|ちゃんみな|1|f|jp|2015|hiphop,pop,sw
DECO*27|デコニーナナ/デコ27|1|m|jp|2008|electronic,pop,net,sw
すとぷり|すとぷり|0|m|jp|2016|pop,net|6
# ================= 日本: アイドル・ダンス =================
嵐|あらし|0|m|jp|1999|pop,idol,dance,johnnys,ended|5
SMAP|スマップ|0|m|jp|1991|pop,idol,dance,johnnys,ended,actor|5
V6|ブイシックス|0|m|jp|1995|pop,idol,dance,johnnys,ended|6
KinKi Kids|キンキキッズ|0|m|jp|1997|pop,idol,johnnys,duo
KAT-TUN|カトゥーン|0|m|jp|2006|pop,idol,dance,johnnys,ended
Hey! Say! JUMP|ヘイセイジャンプ|0|m|jp|2007|pop,idol,dance,johnnys|9
関ジャニ∞|関ジャニエイト/SUPER EIGHT|0|m|jp|2004|pop,idol,johnnys,band|7
Kis-My-Ft2|キスマイ|0|m|jp|2011|pop,idol,dance,johnnys|7
Sexy Zone|セクゾ/timelesz|0|m|jp|2011|pop,idol,dance,johnnys
King & Prince|キンプリ|0|m|jp|2018|pop,idol,dance,johnnys
SixTONES|ストーンズ|0|m|jp|2020|pop,idol,dance,johnnys|6
Snow Man|スノーマン|0|m|jp|2020|pop,idol,dance,johnnys|9
なにわ男子|なにわだんし|0|m|jp|2021|pop,idol,dance,johnnys|7
乃木坂46|のぎざか46|0|f|jp|2012|pop,idol,dance,akimoto|30
AKB48|エーケービー|0|f|jp|2005|pop,idol,dance,akimoto|50
日向坂46|ひなたざか46|0|f|jp|2019|pop,idol,dance,akimoto|20
櫻坂46|さくらざか46|0|f|jp|2020|pop,idol,dance,akimoto|20
欅坂46|けやきざか46|0|f|jp|2016|pop,idol,dance,akimoto,ended|20
ももいろクローバーZ|ももクロ|0|f|jp|2008|pop,idol,dance|4
モーニング娘。|モー娘。|0|f|jp|1997|pop,idol,dance|15
BABYMETAL|ベビーメタル|0|f|jp|2010|metal,rock,idol,dance,global|3
Little Glee Monster|リトグリ|0|f|jp|2014|pop,ballad|5
NiziU|ニジュー|0|f|jp|2020|pop,idol,dance|9
JO1|ジェイオーワン|0|m|jp|2020|pop,idol,dance|11
INI|アイエヌアイ|0|m|jp|2021|pop,idol,dance|11
BE:FIRST|ビーファースト|0|m|jp|2021|pop,rnb,dance|7
EXILE|エグザイル|0|m|jp|2001|pop,rnb,dance,ldh|14
三代目 J SOUL BROTHERS|三代目/サンダイメ|0|m|jp|2010|pop,rnb,dance,ldh|7
FANTASTICS|ファンタスティックス|0|m|jp|2016|pop,dance,ldh|7
E-girls|イーガールズ|0|f|jp|2011|pop,dance,ldh,ended|20
AAA|トリプルエー|0|x|jp|2005|pop,dance,ended,vm|5
Da-iCE|ダイス|0|m|jp|2011|pop,rnb,dance|5
超特急|ちょうとっきゅう|0|m|jp|2012|pop,dance,idol|8
# ================= 韓国 =================
BTS|ビーティーエス/防弾少年団|0|m|kr|2013|pop,hiphop,idol,dance,sw,global|7
BLACKPINK|ブラックピンク/ブルピン|0|f|kr|2016|pop,hiphop,idol,dance,global|4
TWICE|トゥワイス|0|f|kr|2015|pop,idol,dance|9
NewJeans|ニュージーンズ|0|f|kr|2022|pop,rnb,idol,dance|5
Stray Kids|ストレイキッズ/スキズ|0|m|kr|2018|pop,hiphop,idol,dance,sw|8
SEVENTEEN|セブンティーン/セブチ|0|m|kr|2015|pop,idol,dance,sw|13
IVE|アイヴ|0|f|kr|2021|pop,idol,dance|6
aespa|エスパ|0|f|kr|2020|pop,electronic,idol,dance|4
LE SSERAFIM|ルセラフィム|0|f|kr|2022|pop,idol,dance|5
IU|アイユー|1|f|kr|2008|pop,ballad,sw,actor
PSY|サイ|1|m|kr|2001|pop,hiphop,dance,sw,global
EXO|エクソ|0|m|kr|2012|pop,idol,dance|9
BIGBANG|ビッグバン|0|m|kr|2006|pop,hiphop,idol,sw|5
少女時代|SNSD/Girls' Generation|0|f|kr|2007|pop,idol,dance|8
ITZY|イッジ|0|f|kr|2019|pop,idol,dance|5
TOMORROW X TOGETHER|TXT|0|m|kr|2019|pop,idol,dance|5
ENHYPEN|エンハイプン|0|m|kr|2020|pop,idol,dance|7
(G)I-DLE|アイドゥル|0|f|kr|2018|pop,hiphop,idol,dance,sw|5
NCT 127|エヌシーティー|0|m|kr|2016|pop,hiphop,idol,dance|10
ATEEZ|エイティーズ|0|m|kr|2018|pop,hiphop,idol,dance|8
TREASURE|トレジャー|0|m|kr|2020|pop,idol,dance|10
ZEROBASEONE|ゼロベースワン/ゼベワン|0|m|kr|2023|pop,idol,dance|9
RIIZE|ライズ|0|m|kr|2023|pop,idol,dance|7
Red Velvet|レッドベルベット|0|f|kr|2014|pop,idol,dance|5
MAMAMOO|ママムー|0|f|kr|2014|pop,rnb,idol|4
KARA|カラ|0|f|kr|2007|pop,idol,dance|5
東方神起|とうほうしんき/TVXQ|0|m|kr|2003|pop,idol,dance,duo
SHINee|シャイニー|0|m|kr|2008|pop,idol,dance|5
Super Junior|スーパージュニア|0|m|kr|2005|pop,idol,dance|10
G-DRAGON|ジードラゴン|1|m|kr|2009|hiphop,pop,sw
BABYMONSTER|ベイビーモンスター|0|f|kr|2023|pop,hiphop,idol,dance|7
NMIXX|エンミックス|0|f|kr|2022|pop,idol,dance|6
ILLIT|アイリット|0|f|kr|2024|pop,idol,dance|5
# ================= アメリカ: ポップ・R&B・ヒップホップ =================
Taylor Swift|テイラースウィフト|1|f|us|2006|pop,country,sw,global
Ariana Grande|アリアナグランデ|1|f|us|2013|pop,rnb,global
Billie Eilish|ビリーアイリッシュ|1|f|us|2016|pop,electronic,indie,sw,global
Bruno Mars|ブルーノマーズ|1|m|us|2010|pop,rnb,dance,sw,global
Beyoncé|ビヨンセ|1|f|us|1997|pop,rnb,dance,actor,global
Michael Jackson|マイケルジャクソン|1|m|us|1971|pop,rnb,dance,ended,global
Lady Gaga|レディーガガ|1|f|us|2008|pop,electronic,dance,sw,actor,global
Katy Perry|ケイティペリー|1|f|us|2008|pop,dance,global
Olivia Rodrigo|オリヴィアロドリゴ|1|f|us|2021|pop,rock,sw
Justin Timberlake|ジャスティンティンバーレイク|1|m|us|1995|pop,rnb,dance,actor
Britney Spears|ブリトニースピアーズ|1|f|us|1998|pop,dance,global
Madonna|マドンナ|1|f|us|1982|pop,dance,actor,global
Mariah Carey|マライアキャリー|1|f|us|1990|pop,rnb,ballad,global
Whitney Houston|ホイットニーヒューストン|1|f|us|1985|pop,rnb,ballad,actor,ended,global
Selena Gomez|セレーナゴメス|1|f|us|2009|pop,actor
Miley Cyrus|マイリーサイラス|1|f|us|2007|pop,rock,actor
Sabrina Carpenter|サブリナカーペンター|1|f|us|2014|pop,sw
Chappell Roan|チャペルローン|1|f|us|2020|pop,sw
Doja Cat|ドージャキャット|1|f|us|2018|pop,hiphop,rnb
SZA|シザ|1|f|us|2012|rnb
Lizzo|リゾ|1|f|us|2013|pop,hiphop,rnb
Lana Del Rey|ラナデルレイ|1|f|us|2010|pop,indie,sw
Alicia Keys|アリシアキーズ|1|f|us|2001|rnb,pop,sw
Stevie Wonder|スティーヴィーワンダー|1|m|us|1962|rnb,pop,sw
Marvin Gaye|マーヴィンゲイ|1|m|us|1961|rnb,ended
Aretha Franklin|アレサフランクリン|1|f|us|1956|rnb,ended
John Legend|ジョンレジェンド|1|m|us|2004|rnb,pop,ballad
Usher|アッシャー|1|m|us|1994|rnb,pop,dance
Chris Brown|クリスブラウン|1|m|us|2005|rnb,pop,dance
Frank Ocean|フランクオーシャン|1|m|us|2011|rnb,sw
Anderson .Paak|アンダーソンパーク|1|m|us|2012|rnb,hiphop,sw
Eminem|エミネム|1|m|us|1996|hiphop,sw,actor,global
Kendrick Lamar|ケンドリックラマー|1|m|us|2011|hiphop,sw
Jay-Z|ジェイジー|1|m|us|1996|hiphop,sw
Kanye West|カニエウェスト|1|m|us|2004|hiphop,sw
Snoop Dogg|スヌープドッグ|1|m|us|1992|hiphop,actor
2Pac|ツーパック|1|m|us|1991|hiphop,ended,actor
The Notorious B.I.G.|ノトーリアスビッグ|1|m|us|1994|hiphop,ended
50 Cent|フィフティセント|1|m|us|2003|hiphop
Nicki Minaj|ニッキーミナージュ|1|f|us|2010|hiphop,pop
Cardi B|カーディビー|1|f|us|2017|hiphop
Megan Thee Stallion|ミーガンジースタリオン|1|f|us|2019|hiphop
Lil Nas X|リルナズエックス|1|m|us|2019|hiphop,pop,country
J. Cole|ジェイコール|1|m|us|2009|hiphop,sw
Tyler, the Creator|タイラーザクリエイター|1|m|us|2009|hiphop,sw
Juice WRLD|ジュースワールド|1|m|us|2018|hiphop,ended
Lil Wayne|リルウェイン|1|m|us|1999|hiphop
Post Malone|ポストマローン|1|m|us|2015|hiphop,pop,sw
Travis Scott|トラヴィススコット|1|m|us|2013|hiphop,sw
Outkast|アウトキャスト|0|m|us|1994|hiphop,rnb,duo
Frank Sinatra|フランクシナトラ|1|m|us|1935|jazz,pop,ended,actor
Louis Armstrong|ルイアームストロング|1|m|us|1923|jazz,ended
Ella Fitzgerald|エラフィッツジェラルド|1|f|us|1935|jazz,ended
Miles Davis|マイルスデイヴィス|1|m|us|1945|jazz,ended
Norah Jones|ノラジョーンズ|1|f|us|2002|jazz,pop,sw
Elvis Presley|エルヴィスプレスリー|1|m|us|1954|rock,country,ended,actor,global
Johnny Cash|ジョニーキャッシュ|1|m|us|1954|country,folk,ended
Dolly Parton|ドリーパートン|1|f|us|1967|country,actor
Morgan Wallen|モーガンウォーレン|1|m|us|2016|country
Bob Dylan|ボブディラン|1|m|us|1962|folk,rock,sw
# ================= アメリカ: ロック・バンド =================
Maroon 5|マルーン5|0|m|us|2002|pop,rock,sw,band,global
Imagine Dragons|イマジンドラゴンズ|0|m|us|2008|rock,pop,sw,band,global|4
Linkin Park|リンキンパーク|0|m|us|2000|rock,metal,hiphop,sw,band,global
Green Day|グリーンデイ|0|m|us|1987|punk,rock,sw,band|3
Nirvana|ニルヴァーナ|0|m|us|1989|rock,indie,sw,band,ended,global|3
Metallica|メタリカ|0|m|us|1981|metal,rock,sw,band,global|4
Foo Fighters|フーファイターズ|0|m|us|1995|rock,sw,band
Guns N' Roses|ガンズアンドローゼズ|0|m|us|1985|rock,metal,band
Bon Jovi|ボンジョヴィ|0|m|us|1983|rock,band|5
Aerosmith|エアロスミス|0|m|us|1973|rock,band|5
KISS|キッス|0|m|us|1974|rock,metal,band|4
Red Hot Chili Peppers|レッチリ|0|m|us|1984|rock,band|4
Pearl Jam|パールジャム|0|m|us|1990|rock,band|5
System of a Down|システムオブアダウン|0|m|us|1998|metal,rock,band|4
Slipknot|スリップノット|0|m|us|1999|metal,band,faceless|9
My Chemical Romance|マイケミカルロマンス|0|m|us|2002|rock,punk,band|5
Paramore|パラモア|0|x|us|2005|rock,punk,band,vf|3
Fall Out Boy|フォールアウトボーイ|0|m|us|2003|rock,punk,band|4
blink-182|ブリンク182|0|m|us|1995|punk,rock,band|3
The Strokes|ストロークス|0|m|us|2001|rock,indie,band|5
The Killers|ザキラーズ|0|m|us|2004|rock,indie,band|4
Eagles|イーグルス|0|m|us|1971|rock,country,band
The Lumineers|ザルミニアーズ|0|x|us|2005|folk,indie,band,vm
Bon Iver|ボンイヴェール|1|m|us|2007|folk,indie,sw
Skrillex|スクリレックス|1|m|us|2010|electronic
Marshmello|マシュメロ|1|m|us|2015|electronic,faceless,global
The Chainsmokers|チェインスモーカーズ|0|m|us|2012|electronic,pop,duo
# ================= イギリス =================
Coldplay|コールドプレイ|0|m|uk|2000|rock,pop,sw,band,global|4
Oasis|オアシス|0|m|uk|1994|rock,sw,band,global
The Beatles|ビートルズ|0|m|uk|1962|rock,pop,sw,band,ended,global|4
Queen|クイーン|0|m|uk|1973|rock,sw,band,global|4
Radiohead|レディオヘッド|0|m|uk|1992|rock,indie,electronic,sw,band|5
Arctic Monkeys|アークティックモンキーズ|0|m|uk|2006|rock,indie,sw,band|4
Muse|ミューズ|0|m|uk|1999|rock,electronic,band|3
Blur|ブラー|0|m|uk|1991|rock,indie,band|4
Led Zeppelin|レッドツェッペリン|0|m|uk|1969|rock,metal,band,ended,global|4
Pink Floyd|ピンクフロイド|0|m|uk|1965|rock,band,ended|4
The Rolling Stones|ローリングストーンズ|0|m|uk|1962|rock,band,global
Black Sabbath|ブラックサバス|0|m|uk|1968|metal,rock,band,ended|4
Iron Maiden|アイアンメイデン|0|m|uk|1975|metal,band|6
Deep Purple|ディープパープル|0|m|uk|1968|rock,metal,band|5
The Police|ポリス|0|m|uk|1977|rock,reggae,band,ended|3
The Cure|キュアー|0|m|uk|1976|rock,indie,band|4
Depeche Mode|デペッシュモード|0|m|uk|1980|electronic,pop|3
Pet Shop Boys|ペットショップボーイズ|0|m|uk|1981|electronic,pop,duo
Florence + The Machine|フローレンスアンドザマシーン|0|f|uk|2007|indie,rock,band
Bastille|バスティル|0|m|uk|2010|pop,indie,band|4
Mumford & Sons|マムフォードアンドサンズ|0|m|uk|2007|folk,rock,band|4
Gorillaz|ゴリラズ|0|x|uk|1998|rock,hiphop,electronic,indie,faceless
One Direction|ワンダイレクション/1D|0|m|uk|2010|pop,ended,global|5
Little Mix|リトルミックス|0|f|uk|2011|pop,rnb,dance|4
Spice Girls|スパイスガールズ|0|f|uk|1994|pop,dance,ended,global|5
David Bowie|デヴィッドボウイ|1|m|uk|1967|rock,pop,ended,actor
Elton John|エルトンジョン|1|m|uk|1969|pop,rock,ballad,global
Eric Clapton|エリッククラプトン|1|m|uk|1963|rock,jazz,sw
Sting|スティング|1|m|uk|1977|rock,jazz,sw
George Michael|ジョージマイケル|1|m|uk|1981|pop,ended
Robbie Williams|ロビーウィリアムズ|1|m|uk|1990|pop
Ed Sheeran|エドシーラン|1|m|uk|2011|pop,folk,sw,global
Adele|アデル|1|f|uk|2008|pop,rnb,ballad,sw,global
Harry Styles|ハリースタイルズ|1|m|uk|2017|pop,rock,actor,global
Dua Lipa|デュアリパ|1|f|uk|2015|pop,electronic,dance,global
Sam Smith|サムスミス|1|x|uk|2014|pop,rnb,ballad,sw
Amy Winehouse|エイミーワインハウス|1|f|uk|2003|jazz,rnb,sw,ended
Lewis Capaldi|ルイスキャパルディ|1|m|uk|2017|pop,ballad,sw
Rina Sawayama|リナサワヤマ|1|f|uk|2017|pop,electronic,sw
Stormzy|ストームジー|1|m|uk|2014|hiphop
Calvin Harris|カルヴィンハリス|1|m|uk|2007|electronic,pop
# ================= カナダ・オーストラリア・そのほか =================
Drake|ドレイク|1|m|ca|2009|hiphop,rnb,sw,actor,global
The Weeknd|ザウィークエンド|1|m|ca|2011|rnb,pop,electronic,sw,global
Justin Bieber|ジャスティンビーバー|1|m|ca|2009|pop,rnb,global
Celine Dion|セリーヌディオン|1|f|ca|1981|pop,ballad,global
Michael Bublé|マイケルブーブレ|1|m|ca|2003|jazz,pop
Shawn Mendes|ショーンメンデス|1|m|ca|2014|pop,sw
Avril Lavigne|アヴリルラヴィーン|1|f|ca|2002|rock,pop,punk,sw
Bryan Adams|ブライアンアダムス|1|m|ca|1980|rock,sw
Alanis Morissette|アラニスモリセット|1|f|ca|1991|rock,sw
Deadmau5|デッドマウス|1|m|ca|2005|electronic,faceless
Sia|シーア|1|f|au|1997|pop,sw,faceless,global
Kylie Minogue|カイリーミノーグ|1|f|au|1987|pop,dance
5 Seconds of Summer|ファイヴセカンズオブサマー|0|m|au|2011|pop,rock,band|4
AC/DC|エーシーディーシー|0|m|au|1973|rock,metal,band,global|5
Tame Impala|テームインパラ|1|m|au|2008|indie,electronic,rock,sw
Rihanna|リアーナ|1|f|ot|2005|pop,rnb,dance,actor,global,en
Bob Marley|ボブマーリー|1|m|ot|1962|reggae,ended,global,en
Lorde|ロード|1|f|ot|2013|pop,electronic,indie,sw,en
# ================= ヨーロッパ・ラテン・中華圏 =================
Daft Punk|ダフトパンク|0|m|eu|1997|electronic,sw,duo,faceless,ended,global,en
Avicii|アヴィーチー|1|m|eu|2011|electronic,sw,ended,global,en
David Guetta|デヴィッドゲッタ|1|m|eu|2002|electronic,en
Martin Garrix|マーティンギャリックス|1|m|eu|2013|electronic,en
Zedd|ゼッド|1|m|eu|2010|electronic,en
Kygo|カイゴ|1|m|eu|2014|electronic,en
Alan Walker|アランウォーカー|1|m|eu|2015|electronic,faceless,en
Swedish House Mafia|スウェディッシュハウスマフィア|0|m|eu|2008|electronic,en|3
ABBA|アバ|0|x|eu|1972|pop,band,ended,global,en,vf|4
U2|ユーツー|0|m|eu|1980|rock,band,global,en|4
Måneskin|マーネスキン|0|x|eu|2016|rock,band,en,vm|4
Rammstein|ラムシュタイン|0|m|eu|1994|metal,rock,band|6
Scorpions|スコーピオンズ|0|m|eu|1972|rock,metal,band,en|5
Westlife|ウエストライフ|0|m|eu|1998|pop,ballad,en|4
Hozier|ホージア|1|m|eu|2013|rock,folk,sw,en
Enya|エンヤ|1|f|eu|1987|folk,pop,sw,en
Björk|ビョーク|1|f|eu|1993|electronic,indie,sw,en
Stromae|ストロマエ|1|m|eu|2009|electronic,hiphop,pop
Zara Larsson|ザララーソン|1|f|eu|2008|pop,dance,en
Shakira|シャキーラ|1|f|latin|1991|pop,dance,actor,global
Bad Bunny|バッドバニー|1|m|latin|2016|hiphop,global
Luis Fonsi|ルイスフォンシ|1|m|latin|1998|pop
J Balvin|ジェイバルヴィン|1|m|latin|2009|hiphop
Rosalía|ロザリア|1|f|latin|2017|pop,electronic
KAROL G|カロルジー|1|f|latin|2017|hiphop,pop
Ricky Martin|リッキーマーティン|1|m|latin|1984|pop,dance
周杰倫|ジェイチョウ/Jay Chou|1|m|cn|2000|pop,rnb,hiphop,sw,actor
テレサ・テン|鄧麗君/Teresa Teng|1|f|cn|1967|pop,enka,ballad,ended
フェイ・ウォン|王菲/Faye Wong|1|f|cn|1987|pop,ballad,sw
MAYDAY|メイデイ/五月天|0|m|cn|1999|rock,band,sw|5
`;

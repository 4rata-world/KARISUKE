// アーティストあてゲーム: 質問と、最初から入っているアーティストのデータ
// ※ データは、おおよその情報です。間違いがあっても、遊びながら（教えてもらいながら）直っていきます

export interface Question {
  id: string;
  text: string;
}

export const QUESTIONS: Question[] = [
  { id: 'solo', text: '1人で活動していますか？（グループ・バンド・ユニットではなく）' },
  { id: 'male', text: '男性ですか？（グループなら、メンバー全員が男性）' },
  { id: 'female', text: '女性ですか？（グループなら、メンバー全員が女性）' },
  { id: 'jp', text: '日本のアーティストですか？' },
  { id: 'kr', text: '韓国のアーティストですか？' },
  { id: 'us', text: 'アメリカのアーティストですか？' },
  { id: 'uk', text: 'イギリスのアーティストですか？' },
  { id: 'd2020', text: 'デビューは2020年以降ですか？' },
  { id: 'd2015', text: 'デビューは2015年以降ですか？' },
  { id: 'd2010', text: 'デビューは2010年以降ですか？' },
  { id: 'd2000', text: 'デビューは2000年以降ですか？' },
  { id: 'd1990', text: 'デビューは1989年以前ですか？' },
  { id: 'rock', text: 'ロック（バンドサウンド）のイメージがありますか？' },
  { id: 'pop', text: 'ポップスのイメージがありますか？' },
  { id: 'hiphop', text: 'ラップ・ヒップホップを歌いますか？' },
  { id: 'rnb', text: 'R&B・ソウルのイメージがありますか？' },
  { id: 'electronic', text: 'エレクトロ・ダンスミュージックのイメージがありますか？' },
  { id: 'idol', text: 'アイドルグループですか？' },
  { id: 'anime', text: 'アニメの主題歌を歌ったことがありますか？' },
  { id: 'net', text: 'インターネット（ボカロ・歌い手・動画サイトなど）から人気が出ましたか？' },
  { id: 'sw', text: '自分たちで作詞作曲をしていますか？' },
  { id: 'metal', text: 'メタルやハードロックですか？' },
  { id: 'duo', text: '2人組ですか？' },
  { id: 'band', text: '楽器を演奏する「バンド」ですか？' },
];

export const TAGS = ['rock', 'pop', 'hiphop', 'rnb', 'electronic', 'idol', 'anime', 'net', 'sw', 'metal', 'duo', 'band'];

// 1行 = 1アーティスト
// 名前 | 別の呼び方（/ 区切り） | ソロなら1 | 性別（m=男性のみ, f=女性のみ, x=それ以外） | 国（jp, kr, us, uk, ot=その他） | デビュー年 | タグ
// タグ: rock pop hiphop rnb electronic idol anime net(ネット出身) sw(自分たちで作詞作曲) metal duo(2人組) band(楽器を演奏するバンド)
export const SEED_TEXT = `
# ---- 日本 ----
YOASOBI|ヨアソビ|0|x|jp|2019|pop,electronic,anime,net,sw,duo
Ado|アド|1|f|jp|2020|pop,rock,anime,net
米津玄師|よねづけんし/Kenshi Yonezu/ハチ|1|m|jp|2012|pop,rock,anime,net,sw
Official髭男dism|ヒゲダン/ひげだん|0|m|jp|2015|pop,rock,anime,sw,band
King Gnu|キングヌー|0|m|jp|2017|rock,pop,anime,sw,band
Mrs. GREEN APPLE|ミセス/ミセスグリーンアップル|0|m|jp|2015|pop,rock,sw,band
back number|バックナンバー|0|m|jp|2011|rock,pop,sw,band
あいみょん|Aimyon|1|f|jp|2016|pop,rock,sw
優里|ゆうり|1|m|jp|2020|pop,net,sw
Vaundy|バウンディ|1|m|jp|2019|pop,rock,sw
星野源|ほしのげん|1|m|jp|2010|pop,sw
宇多田ヒカル|うただひかる|1|f|jp|1998|pop,rnb,sw
椎名林檎|しいなりんご|1|f|jp|1998|rock,pop,sw
Perfume|パフューム|0|f|jp|2005|pop,electronic
嵐|あらし|0|m|jp|1999|pop,idol
SixTONES|ストーンズ|0|m|jp|2020|pop,idol
Snow Man|スノーマン|0|m|jp|2020|pop,idol
King & Prince|キンプリ|0|m|jp|2018|pop,idol
Hey! Say! JUMP|ヘイセイジャンプ|0|m|jp|2007|pop,idol
乃木坂46|のぎざか46|0|f|jp|2012|pop,idol
AKB48|エーケービー|0|f|jp|2005|pop,idol
BABYMETAL|ベビーメタル|0|f|jp|2010|metal,rock,idol
ONE OK ROCK|ワンオク|0|m|jp|2005|rock,sw,band
RADWIMPS|ラッドウィンプス|0|m|jp|2003|rock,anime,sw,band
サカナクション|Sakanaction|0|x|jp|2007|rock,electronic,sw,band
Mr.Children|ミスチル|0|m|jp|1992|rock,pop,sw,band
サザンオールスターズ|サザン|0|x|jp|1978|rock,pop,sw,band
B'z|ビーズ|0|m|jp|1988|rock,sw,duo,band
X JAPAN|エックスジャパン|0|m|jp|1989|rock,metal,sw,band
GLAY|グレイ|0|m|jp|1994|rock,sw,band
L'Arc〜en〜Ciel|ラルク|0|m|jp|1994|rock,sw,band
スピッツ|Spitz|0|m|jp|1991|rock,sw,band
東京事変|とうきょうじへん|0|x|jp|2004|rock,sw,band
UVERworld|ウーバーワールド|0|m|jp|2005|rock,sw,band
LiSA|リサ|1|f|jp|2011|pop,rock,anime
Aimer|エメ|1|f|jp|2011|pop,anime
藤井風|ふじいかぜ|1|m|jp|2020|pop,rnb,sw
imase|イマセ|1|m|jp|2022|pop,net,sw
中島みゆき|なかじまみゆき|1|f|jp|1975|pop,sw
松任谷由実|ユーミン|1|f|jp|1972|pop,sw
山下達郎|やましたたつろう|1|m|jp|1975|pop,sw
福山雅治|ふくやままさはる|1|m|jp|1990|pop,sw
浜崎あゆみ|はまさきあゆみ|1|f|jp|1998|pop,sw
安室奈美恵|あむろなみえ|1|f|jp|1992|pop,rnb
水樹奈々|みずきなな|1|f|jp|2000|pop,anime
Creepy Nuts|クリーピーナッツ|0|m|jp|2013|hiphop,sw,duo
Little Glee Monster|リトグリ|0|f|jp|2014|pop
三代目 J SOUL BROTHERS|三代目/サンダイメ|0|m|jp|2010|pop,rnb
EXILE|エグザイル|0|m|jp|2001|pop,rnb
きゃりーぱみゅぱみゅ|きゃりー|1|f|jp|2011|pop,electronic
Superfly|スーパーフライ|0|f|jp|2007|rock,sw
ずっと真夜中でいいのに。|ずとまよ|0|x|jp|2018|rock,pop,net,sw,band
Eve|イブ|1|m|jp|2019|rock,pop,anime,net,sw
ヨルシカ|Yorushika|0|x|jp|2017|rock,net,sw,duo
Tuki.|ツキ|1|f|jp|2021|pop,net
SEKAI NO OWARI|セカオワ|0|x|jp|2010|pop,rock,sw,band
いきものがかり|いきものがかり|0|x|jp|2006|pop,sw
コブクロ|Kobukuro|0|m|jp|2001|pop,sw,duo
ゆず|YUZU|0|m|jp|1996|pop,sw,duo
# ---- 韓国 ----
BTS|ビーティーエス/防弾少年団|0|m|kr|2013|pop,hiphop,idol,sw
BLACKPINK|ブラックピンク/ブルピン|0|f|kr|2016|pop,hiphop,idol
TWICE|トゥワイス|0|f|kr|2015|pop,idol
NewJeans|ニュージーンズ|0|f|kr|2022|pop,rnb,idol
Stray Kids|ストレイキッズ/スキズ|0|m|kr|2018|pop,hiphop,idol,sw
SEVENTEEN|セブンティーン/セブチ|0|m|kr|2015|pop,idol,sw
IVE|アイヴ|0|f|kr|2021|pop,idol
aespa|エスパ|0|f|kr|2020|pop,electronic,idol
LE SSERAFIM|ルセラフィム|0|f|kr|2022|pop,idol
IU|アイユー|1|f|kr|2008|pop,sw
PSY|サイ|1|m|kr|2001|pop,hiphop,sw
EXO|エクソ|0|m|kr|2012|pop,idol
BIGBANG|ビッグバン|0|m|kr|2006|pop,hiphop,idol,sw
少女時代|SNSD/Girls' Generation|0|f|kr|2007|pop,idol
ITZY|イッジ|0|f|kr|2019|pop,idol
TOMORROW X TOGETHER|TXT|0|m|kr|2019|pop,idol
ENHYPEN|エンハイプン|0|m|kr|2020|pop,idol
(G)I-DLE|アイドゥル|0|f|kr|2018|pop,hiphop,idol,sw
# ---- アメリカ・その他 ----
Taylor Swift|テイラースウィフト|1|f|us|2006|pop,sw
Ariana Grande|アリアナグランデ|1|f|us|2013|pop,rnb
Billie Eilish|ビリーアイリッシュ|1|f|us|2016|pop,electronic,sw
Bruno Mars|ブルーノマーズ|1|m|us|2010|pop,rnb,sw
Eminem|エミネム|1|m|us|1996|hiphop,sw
Kendrick Lamar|ケンドリックラマー|1|m|us|2011|hiphop,sw
Drake|ドレイク|1|m|ot|2009|hiphop,rnb,sw
The Weeknd|ザウィークエンド|1|m|ot|2011|rnb,pop,electronic,sw
Beyoncé|ビヨンセ|1|f|us|1997|pop,rnb
Michael Jackson|マイケルジャクソン|1|m|us|1971|pop,rnb
Lady Gaga|レディーガガ|1|f|us|2008|pop,electronic,sw
Katy Perry|ケイティペリー|1|f|us|2008|pop
Justin Bieber|ジャスティンビーバー|1|m|ot|2009|pop,rnb
Olivia Rodrigo|オリヴィアロドリゴ|1|f|us|2021|pop,rock,sw
Maroon 5|マルーン5|0|m|us|2002|pop,rock,sw,band
Imagine Dragons|イマジンドラゴンズ|0|m|us|2008|rock,pop,sw,band
Linkin Park|リンキンパーク|0|m|us|2000|rock,metal,hiphop,sw,band
Green Day|グリーンデイ|0|m|us|1987|rock,sw,band
Nirvana|ニルヴァーナ|0|m|us|1989|rock,sw,band
Metallica|メタリカ|0|m|us|1981|metal,rock,sw,band
Foo Fighters|フーファイターズ|0|m|us|1995|rock,sw,band
Post Malone|ポストマローン|1|m|us|2015|hiphop,pop,sw
Travis Scott|トラヴィススコット|1|m|us|2013|hiphop,sw
Rihanna|リアーナ|1|f|ot|2005|pop,rnb
Daft Punk|ダフトパンク|0|m|ot|1997|electronic,sw,duo
Avicii|アヴィーチー|1|m|ot|2011|electronic,sw
# ---- イギリス ----
Coldplay|コールドプレイ|0|m|uk|2000|rock,pop,sw,band
Oasis|オアシス|0|m|uk|1994|rock,sw,band
The Beatles|ビートルズ|0|m|uk|1962|rock,pop,sw,band
Queen|クイーン|0|m|uk|1973|rock,sw,band
Ed Sheeran|エドシーラン|1|m|uk|2011|pop,sw
Adele|アデル|1|f|uk|2008|pop,rnb,sw
Harry Styles|ハリースタイルズ|1|m|uk|2017|pop,rock,sw
One Direction|ワンダイレクション/1D|0|m|uk|2010|pop
Radiohead|レディオヘッド|0|m|uk|1992|rock,electronic,sw,band
Arctic Monkeys|アークティックモンキーズ|0|m|uk|2006|rock,sw,band
Sam Smith|サムスミス|1|x|uk|2014|pop,rnb,sw
Dua Lipa|デュアリパ|1|f|uk|2015|pop,electronic
Calvin Harris|カルヴィンハリス|1|m|uk|2007|electronic
`;

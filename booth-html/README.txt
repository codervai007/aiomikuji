AIおみくじ ブース（HTML・CSS・JavaScript だけの版）
================================================

必要なもの：Google Chrome だけ（Node.js・インターネット・インストールは不要）

■ 起動
  1. このフォルダをブースのパソコンにコピーする（場所はどこでもOK）
  2. start-booth.bat をダブルクリック → おみくじ画面が開く
  3. 裏側モニターを使うときは start-monitor.bat をダブルクリック
     （2台目の画面にドラッグして F11 で全画面）
  ・全画面にしたいときは F11、戻すときも F11
  ・終わるときはウィンドウを閉じる

■ start-booth.bat を使う理由
  Chrome を次の設定で開くため：
  ・印刷ダイアログなしで印刷（--kiosk-printing）
  ・音と動画がタップなしで再生（--autoplay-policy=no-user-gesture-required）
  ・炎の文字の黒い背景を消す処理が動く（--allow-file-access-from-files）
  index.html などを直接ダブルクリックしても動きますが、上の3つは効きません。

■ 画面
  omikuji.html  おみくじ画面（来場者が使う）
  monitor.html  裏側モニター（おみくじ画面と自動で連動）
  staff.html    スタッフ設定（PIN：1234。変更は js/staff.js の PIN の行）
  index.html    3つの画面への入口
  omikuji.html?test=win  当たりのテスト（記録されません）

■ 結果のQRコード（通信なし）
  結果画面のキツネのQRコードには、おみくじの文そのものが入っています。
  スマホのカメラで読み取ると、運勢と文がスマホに表示されます（インターネット不要）。
  ※ リンクではなく文字なので、表示のされ方は機種によって少し違います。

■ データ
  設定・アンケート記録は、このパソコンの Chrome の中だけに保存されます。
  イベント後はスタッフ設定の「CSVを保存」で書き出してください。
  使うパソコンは1台に決めてください（記録はパソコンごとに別々です）。

■ おみくじの文章を増やす（Copilot で作った文など）
  js/lines.js の中のリストに1行ずつ追加します。

■ フォルダの中身
  css/     見た目
  js/      動き（qrcode.min.js：QRコード作成 / core.js：抽選・保存・音 / kiosk.js：おみくじ画面 / effects.js：演出
           monitor.js / staff.js / home.js / lines.js：おみくじの文章）
  media/   動画・画像・音
  fonts/   フォント（使う文字だけを収録。ライセンスは fonts/OFL-*.txt）

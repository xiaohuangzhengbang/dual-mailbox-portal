<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Dual Mailbox Portal</title>
  <link rel="stylesheet" href="/screen.css">
</head>
<body>
  <header class="masthead">
    <div class="brand">
      <span class="mark" aria-hidden="true">M</span>
      <div>
        <p class="eyebrow">MAIL WORKSPACE / 01</p>
        <h1>Dual Mailbox Portal</h1>
      </div>
    </div>
    <p class="note">Sign in to each inbox separately. Mail stays on its own server.</p>
    <nav aria-label="Jump to a mailbox">
      <a href="#mailbox-one">{{NAME_0}}</a>
      <a href="#mailbox-two">{{NAME_1}}</a>
    </nav>
  </header>
  <main class="workspace" aria-label="Two mailboxes">
    <section class="pane" id="mailbox-one" aria-labelledby="mailbox-one-title">
      <header class="pane-head">
        <div>
          <h2 id="mailbox-one-title">{{NAME_0}}</h2>
          <p>{{HOST_0}}</p>
        </div>
        <a href="{{OPEN_0}}" target="_blank" rel="noopener noreferrer">Open separately <span aria-hidden="true">&#8599;</span></a>
      </header>
      <iframe src="{{FRAME_0}}" title="{{NAME_0}} webmail" referrerpolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads"></iframe>
    </section>
    <section class="pane" id="mailbox-two" aria-labelledby="mailbox-two-title">
      <header class="pane-head">
        <div>
          <h2 id="mailbox-two-title">{{NAME_1}}</h2>
          <p>{{HOST_1}}</p>
        </div>
        <a href="{{OPEN_1}}" target="_blank" rel="noopener noreferrer">Open separately <span aria-hidden="true">&#8599;</span></a>
      </header>
      <iframe src="{{FRAME_1}}" title="{{NAME_1}} webmail" referrerpolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads"></iframe>
    </section>
  </main>
</body>
</html>

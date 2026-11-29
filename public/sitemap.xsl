<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
                xmlns:html="http://www.w3.org/TR/REC-html40"
                xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9"
                xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
                xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html xmlns="http://www.w3.org/1999/xhtml" lang="en">
      <head>
        <title>XML Sitemap | Fantasy Forge Creations</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <meta name="robots" content="noindex, follow"/>
        <style type="text/css">
          :root {
            --bg-dark: #0f0d0b;
            --bg-card: #181512;
            --bg-card-hover: #221e1a;
            --border: #2e2822;
            --border-highlight: #d97706;
            --text-main: #f5f5f4;
            --text-muted: #a8a29e;
            --text-dim: #78716c;
            --brand-primary: #f59e0b;
            --brand-gold: #fbbf24;
            --accent-green: #10b981;
            --accent-blue: #38bdf8;
            --accent-purple: #c084fc;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
            background-color: var(--bg-dark);
            color: var(--text-main);
            line-height: 1.5;
            padding: 24px;
            font-size: 14px;
          }
          .container {
            max-width: 1400px;
            margin: 0 auto;
          }
          header {
            background: linear-gradient(135deg, #1f1b16 0%, #14110e 100%);
            border: 1px solid var(--border);
            border-radius: 16px;
            padding: 28px 32px;
            margin-bottom: 24px;
            box-shadow: 0 10px 30px -10px rgba(0,0,0,0.5);
          }
          .brand-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 16px;
            margin-bottom: 16px;
          }
          .title-area h1 {
            font-size: 24px;
            font-weight: 800;
            color: #ffffff;
            letter-spacing: -0.02em;
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .title-area h1 span.badge {
            font-size: 11px;
            text-transform: uppercase;
            font-weight: 700;
            letter-spacing: 0.08em;
            background: rgba(245, 158, 11, 0.15);
            color: var(--brand-gold);
            border: 1px solid rgba(245, 158, 11, 0.4);
            padding: 4px 10px;
            border-radius: 20px;
          }
          .subtitle {
            color: var(--text-muted);
            font-size: 13px;
            margin-top: 4px;
            max-width: 900px;
          }
          .actions-row {
            display: flex;
            align-items: center;
            gap: 12px;
            flex-wrap: wrap;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-size: 12px;
            font-weight: 600;
            padding: 8px 14px;
            border-radius: 8px;
            text-decoration: none;
            cursor: pointer;
            border: 1px solid var(--border);
            background: #231f1a;
            color: var(--text-main);
            transition: all 0.15s ease;
          }
          .btn:hover {
            background: #2e2822;
            border-color: var(--brand-primary);
            color: #ffffff;
          }
          .btn-primary {
            background: var(--brand-primary);
            color: #0f0d0b;
            border-color: var(--brand-primary);
          }
          .btn-primary:hover {
            background: var(--brand-gold);
            color: #000000;
          }
          .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 14px;
            margin-bottom: 24px;
          }
          .stat-card {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: 12px;
            padding: 16px 20px;
          }
          .stat-label {
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: var(--text-dim);
            font-weight: 700;
            margin-bottom: 6px;
          }
          .stat-value {
            font-size: 26px;
            font-weight: 800;
            color: #ffffff;
          }
          .search-bar-wrap {
            margin-bottom: 20px;
            position: relative;
          }
          .search-input {
            width: 100%;
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: 10px;
            padding: 14px 18px;
            color: #ffffff;
            font-size: 14px;
            outline: none;
            transition: border-color 0.15s;
          }
          .search-input:focus {
            border-color: var(--brand-primary);
            box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.15);
          }
          .table-wrap {
            background: var(--bg-card);
            border: 1px solid var(--border);
            border-radius: 14px;
            overflow: hidden;
            box-shadow: 0 4px 20px rgba(0,0,0,0.3);
          }
          table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
          }
          thead th {
            background: #1c1814;
            color: var(--text-muted);
            font-size: 11px;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            font-weight: 700;
            padding: 14px 18px;
            border-bottom: 1px solid var(--border);
          }
          tbody tr {
            border-bottom: 1px solid #1f1b17;
            transition: background-color 0.1s;
          }
          tbody tr:hover {
            background-color: var(--bg-card-hover);
          }
          tbody td {
            padding: 12px 18px;
            vertical-align: middle;
            font-size: 13px;
          }
          .url-link {
            color: #38bdf8;
            text-decoration: none;
            font-weight: 500;
            word-break: break-all;
          }
          .url-link:hover {
            text-decoration: underline;
            color: #7dd3fc;
          }
          .badge-type {
            display: inline-block;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            padding: 3px 8px;
            border-radius: 6px;
          }
          .badge-core { background: rgba(56, 189, 248, 0.12); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3); }
          .badge-product { background: rgba(245, 158, 11, 0.12); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3); }
          .badge-blog { background: rgba(192, 132, 252, 0.12); color: #c084fc; border: 1px solid rgba(192, 132, 252, 0.3); }
          .badge-landing { background: rgba(16, 185, 129, 0.12); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3); }
          
          .priority-pill {
            font-family: monospace;
            font-size: 12px;
            font-weight: 700;
            padding: 2px 6px;
            border-radius: 4px;
            background: #231f1a;
            color: var(--text-main);
          }
          .img-cell {
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .img-thumb {
            width: 36px;
            height: 36px;
            border-radius: 6px;
            object-fit: cover;
            border: 1px solid var(--border);
            background: #231f1a;
          }
          .img-meta {
            font-size: 11px;
            color: var(--text-muted);
            max-width: 260px;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .img-meta a {
            color: var(--brand-gold);
            text-decoration: none;
          }
          .img-meta a:hover {
            text-decoration: underline;
          }
          .copy-toast {
            display: none;
            position: fixed;
            bottom: 24px;
            right: 24px;
            background: #10b981;
            color: #0f0d0b;
            font-weight: 700;
            padding: 10px 18px;
            border-radius: 8px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.4);
            font-size: 13px;
            z-index: 9999;
          }
        </style>
        <script type="text/javascript">
          function filterSitemap() {
            var input = document.getElementById('sitemapFilter');
            var filter = input.value.toLowerCase();
            var table = document.getElementById('sitemapTable');
            var trs = table.getElementsByTagName('tr');
            var visibleCount = 0;

            for (var i = 1; i &lt; trs.length; i++) {
              var tdUrl = trs[i].getElementsByTagName('td')[1];
              var tdTitle = trs[i].getElementsByTagName('td')[2];
              if (tdUrl || tdTitle) {
                var txtValue = (tdUrl ? tdUrl.textContent || tdUrl.innerText : '') + ' ' + 
                               (tdTitle ? tdTitle.textContent || tdTitle.innerText : '');
                if (txtValue.toLowerCase().indexOf(filter) &gt; -1) {
                  trs[i].style.display = '';
                  visibleCount++;
                } else {
                  trs[i].style.display = 'none';
                }
              }
            }
          }
          function copySitemapUrl() {
            navigator.clipboard.writeText(window.location.href);
            var toast = document.getElementById('copyToast');
            toast.style.display = 'block';
            setTimeout(function() { toast.style.display = 'none'; }, 2500);
          }
        </script>
      </head>
      <body>
        <div class="container">
          <header>
            <div class="brand-row">
              <div class="title-area">
                <h1>
                  Fantasy Forge Creations
                  <span class="badge">Sitemaps.org 0.9 + Image 1.1</span>
                </h1>
                <p class="subtitle">
                  Canonical search index generated for search engines (Google, Bing, DuckDuckGo) and AI agents (Perplexity, Gemini, ChatGPT). All URLs are fully-qualified absolute HTTPS endpoints with validated image references.
                </p>
              </div>
              <div class="actions-row">
                <button class="btn btn-primary" onclick="copySitemapUrl()">
                  Copy Sitemap URL
                </button>
                <a class="btn" href="https://search.google.com/search-console/sitemaps" target="_blank" rel="noopener">
                  Google Search Console
                </a>
                <a class="btn" href="/robots.txt" target="_blank">
                  View robots.txt
                </a>
              </div>
            </div>
          </header>

          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-label">Total Indexed URLs</div>
              <div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url)"/></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Product URLs</div>
              <div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url[contains(sitemap:loc, '/products/')])"/></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Chronicles &amp; Blog Posts</div>
              <div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url[contains(sitemap:loc, '/blogs/')])"/></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Core &amp; Landing Pages</div>
              <div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url[not(contains(sitemap:loc, '/products/')) and not(contains(sitemap:loc, '/blogs/'))])"/></div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Indexed High-Res Images</div>
              <div class="stat-value"><xsl:value-of select="count(sitemap:urlset/sitemap:url/image:image)"/></div>
            </div>
          </div>

          <div class="search-bar-wrap">
            <input type="text" id="sitemapFilter" class="search-input" placeholder="Filter by URL or title keyword (e.g. 'sorcerer', 'drake', 'catalog', 'battlemap', 'faq')..." onkeyup="filterSitemap()"/>
          </div>

          <div class="table-wrap">
            <table id="sitemapTable">
              <thead>
                <tr>
                  <th style="width: 45px;">#</th>
                  <th>Indexed Page URL</th>
                  <th>Image Asset</th>
                  <th style="width: 100px;">Type</th>
                  <th style="width: 90px;">Frequency</th>
                  <th style="width: 75px;">Priority</th>
                  <th style="width: 110px;">Last Modified</th>
                </tr>
              </thead>
              <tbody>
                <xsl:for-each select="sitemap:urlset/sitemap:url">
                  <xsl:variable name="locStr" select="sitemap:loc"/>
                  <tr>
                    <td style="color: var(--text-dim); font-size: 11px;">
                      <xsl:value-of select="position()"/>
                    </td>
                    <td>
                      <a class="url-link" href="{$locStr}" target="_blank">
                        <xsl:value-of select="$locStr"/>
                      </a>
                    </td>
                    <td>
                      <xsl:choose>
                        <xsl:when test="image:image">
                          <xsl:variable name="imgLoc" select="image:image/image:loc"/>
                          <div class="img-cell">
                            <img class="img-thumb" src="{$imgLoc}" alt="" loading="lazy" onerror="this.style.display='none'"/>
                            <div class="img-meta">
                              <div><xsl:value-of select="image:image/image:title"/></div>
                              <a href="{$imgLoc}" target="_blank" rel="noopener">View Image &#8599;</a>
                            </div>
                          </div>
                        </xsl:when>
                        <xsl:otherwise>
                          <span style="color: var(--text-dim); font-size: 11px;">—</span>
                        </xsl:otherwise>
                      </xsl:choose>
                    </td>
                    <td>
                      <xsl:choose>
                        <xsl:when test="contains($locStr, '/products/')">
                          <span class="badge-type badge-product">Product</span>
                        </xsl:when>
                        <xsl:when test="contains($locStr, '/blogs/')">
                          <span class="badge-type badge-blog">Blog</span>
                        </xsl:when>
                        <xsl:when test="contains($locStr, '/landing/')">
                          <span class="badge-type badge-landing">Landing</span>
                        </xsl:when>
                        <xsl:otherwise>
                          <span class="badge-type badge-core">Core</span>
                        </xsl:otherwise>
                      </xsl:choose>
                    </td>
                    <td style="color: var(--text-muted); font-size: 12px;">
                      <xsl:value-of select="sitemap:changefreq"/>
                    </td>
                    <td>
                      <span class="priority-pill">
                        <xsl:value-of select="sitemap:priority"/>
                      </span>
                    </td>
                    <td style="color: var(--text-muted); font-size: 12px;">
                      <xsl:value-of select="sitemap:lastmod"/>
                    </td>
                  </tr>
                </xsl:for-each>
              </tbody>
            </table>
          </div>
        </div>

        <div id="copyToast" class="copy-toast">
          &#10003; Sitemap URL copied to clipboard!
        </div>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>

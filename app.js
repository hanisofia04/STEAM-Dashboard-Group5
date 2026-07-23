/* ============================================================
   Steam Release Analytics — dashboard logic (D3 v7, vanilla JS)
   Data source: games_clean.csv, loaded and aggregated in the browser
   at startup (see loadData() / buildDatasets() near the bottom).
   DASHBOARD_DATA (aggregates) and GAMES_DATA (full cleaned population)
   are populated once the CSV finishes loading.
   ============================================================ */

let DASHBOARD_DATA = null;
let GAMES_DATA = null;

const genreColor = d3.scaleOrdinal()
  .range(['#4cd9e0','#ff5fa2','#ffb84d','#9d7bff','#6bd98f','#e0d84c','#5f9eff','#ff8a5f','#c96bff','#6be0c9']);

const state = {
  yearMin: 2010, yearMax: 2026,
  priceMax: 70,
  activeGenres: new Set(), // populated once genres are known
  hoverGenre: null,
  selectedCell: null,   // {genre, year}
  search: '',
  sortKey: 'recommendations', sortDir: -1,
  selectedGame: null,
};

const tooltip = d3.select('#tooltip');
function showTip(html, evt){
  tooltip.html(html).style('opacity',1)
    .style('left', (evt.clientX+14)+'px').style('top', (evt.clientY+14)+'px');
}
function moveTip(evt){
  tooltip.style('left', (evt.clientX+14)+'px').style('top', (evt.clientY+14)+'px');
}
function hideTip(){ tooltip.style('opacity',0); }

function fmtNum(n){
  if(n==null) return '–';
  if(n>=1e9) return (n/1e9).toFixed(1)+'B';
  if(n>=1e6) return (n/1e6).toFixed(1)+'M';
  if(n>=1e3) return (n/1e3).toFixed(1)+'K';
  return Math.round(n).toLocaleString();
}
function fmtPrice(p){ return p===0 ? 'Free' : '$'+p.toFixed(2); }

/* ============================================================
   MODE SWITCHING (User-Centered Design: 3 groups)
   ============================================================ */
document.querySelectorAll('.mode-switch button').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    document.querySelectorAll('.mode-switch button').forEach(b=>{b.classList.remove('active'); b.setAttribute('aria-selected','false');});
    btn.classList.add('active'); btn.setAttribute('aria-selected','true');
    // preserve theme-light (only className-replaced before, which wiped it) across mode switches
    document.body.classList.remove('mode-explorer','mode-analyst','mode-comfort');
    document.body.classList.add('mode-' + btn.dataset.mode);
    if(btn.dataset.mode === 'explorer'){
      document.getElementById('explorerTileView').classList.add('hide');
      document.getElementById('explorerCategoryView').classList.remove('hide');
      if(DASHBOARD_DATA) renderExplorer();
    }
  });
});

document.getElementById('themeToggle').addEventListener('click', function(){
  const isLight = document.body.classList.toggle('theme-light');
  this.textContent = isLight ? '🌙 Dark mode' : '☀️ Light mode';
});

document.getElementById('moreFiltersBtn').addEventListener('click', function(){
  const group = document.getElementById('priceFilterGroup');
  const expanded = group.classList.toggle('expanded');
  this.textContent = expanded ? '－ Hide extra filters' : '＋ More filters (price)';
});

/* ============================================================
   FILTER SIDEBAR — built once the CSV has loaded (see initFilterUI)
   ============================================================ */
const genreChipsEl = d3.select('#genreChips');

function initFilterUI(){
  genreChipsEl.selectAll('.genre-chip')
    .data(DASHBOARD_DATA.top_genres)
    .join('div')
    .attr('class','genre-chip active')
    .attr('tabindex',0)
    .attr('role','button')
    .style('border-color', d=>genreColor(d))
    .text(d=>d)
    .on('click', function(evt,d){
      if(state.activeGenres.has(d)){ state.activeGenres.delete(d); d3.select(this).classed('active',false); }
      else { state.activeGenres.add(d); d3.select(this).classed('active',true); }
      renderAll();
    });

  d3.select('#yearMin').attr('min', DASHBOARD_DATA.kpi.year_min).attr('max', DASHBOARD_DATA.kpi.year_max).property('value', state.yearMin);
  d3.select('#yearMax').attr('min', DASHBOARD_DATA.kpi.year_min).attr('max', DASHBOARD_DATA.kpi.year_max).property('value', state.yearMax);
  updateYearLabel();  d3.select('#priceLabel').text('No limit');
}

d3.select('#yearMin').on('input', function(){
  state.yearMin = Math.min(+this.value, state.yearMax);
  updateYearLabel(); renderAll();
});
d3.select('#yearMax').on('input', function(){
  state.yearMax = Math.max(+this.value, state.yearMin);
  updateYearLabel(); renderAll();
});
function updateYearLabel(){
  d3.select('#yearRangeLabel').text(state.yearMin + ' – ' + state.yearMax);
  const minEl = document.getElementById('yearMin');
  const maxEl = document.getElementById('yearMax');
  if(!minEl || !maxEl) return;
  const lo = +minEl.min, hi = +minEl.max;
  const span = hi - lo || 1;
  const leftPct = ((state.yearMin - lo) / span) * 100;
  const rightPct = ((state.yearMax - lo) / span) * 100;
  const fill = document.getElementById('yearRangeFill');
  if(fill){
    fill.style.left = leftPct + '%';
    fill.style.width = (rightPct - leftPct) + '%';
  }
}
d3.select('#priceMax').on('input', function(){
  state.priceMax = +this.value;
  d3.select('#priceLabel').text(state.priceMax>=70 ? 'No limit' : '$'+state.priceMax);
  renderAll();
});
d3.select('#resetFilters').on('click', ()=>{
  state.yearMin=DASHBOARD_DATA.kpi.year_min; state.yearMax=DASHBOARD_DATA.kpi.year_max; state.priceMax=70;
  state.activeGenres = new Set(DASHBOARD_DATA.top_genres);
  state.selectedCell = null; state.search=''; state.selectedGame=null;
  d3.select('#yearMin').property('value',state.yearMin);
  d3.select('#yearMax').property('value',state.yearMax);
  d3.select('#priceMax').property('value',70);
  d3.select('#searchBox').property('value','');
  genreChipsEl.selectAll('.genre-chip').classed('active', true);
  updateYearLabel(); d3.select('#priceLabel').text('No limit');
  renderAll();
});

/* ============================================================
   DERIVED / FILTERED DATA
   ============================================================ */
function filteredGames(){
  return GAMES_DATA.filter(g =>
    g.year >= state.yearMin && g.year <= state.yearMax &&
    g.price <= state.priceMax &&
    state.activeGenres.has(g.genre) &&
    (state.search==='' || g.name.toLowerCase().includes(state.search) || (g.developer||'').toLowerCase().includes(state.search))
  );
}

/* ============================================================
   KPI CARDS
   ============================================================ */
function renderKPIs(){
  const games = filteredGames();
  const totalRecs = d3.sum(games, d=>d.recommendations);
  const avgReview = d3.mean(games.filter(d=>d.review_pct!=null), d=>d.review_pct);
  const avgPrice = d3.mean(games, d=>d.price);
  const freePct = games.length ? (games.filter(d=>d.price===0).length/games.length*100) : 0;

  const kpis = [
    {label:'Titles', value: fmtNum(games.length), cls:'', sub: DASHBOARD_DATA.kpi.total_games.toLocaleString()+' total in dataset'},
    {label:'Total Recommendations', value: fmtNum(totalRecs), cls:'magenta', sub:'sum across filtered titles'},
    {label:'Avg. Review Score', value: (avgReview? avgReview.toFixed(1):'–')+'%', cls:'amber', sub:'positive review share'},
    {label:'Avg. Price', value: avgPrice!=null? fmtPrice(avgPrice):'–', cls:'violet', sub: freePct.toFixed(0)+'% free-to-play'},
    {label:'Windows / Mac / Linux', value: DASHBOARD_DATA.kpi.windows_pct+'%', cls:'', sub: DASHBOARD_DATA.kpi.mac_pct+'% Mac · '+DASHBOARD_DATA.kpi.linux_pct+'% Linux'},
  ];
  const sel = d3.select('#kpiGrid').selectAll('.kpi-card').data(kpis);
  const enter = sel.join('div').attr('class','kpi-card');
  enter.html(d=>`<div class="label">${d.label}</div><div class="value ${d.cls}">${d.value}</div><div class="sub">${d.sub}</div>`);
}

/* ============================================================
   YEAR TREND — combo bar (price) + line (releases)
   ============================================================ */
function renderYearTrend(){
  const svgEl = d3.select('#yearTrendChart');
  const width = svgEl.node().parentNode.clientWidth;
  const height = 300;
  const margin = {top:20,right:56,bottom:34,left:50};
  svgEl.attr('viewBox',`0 0 ${width} ${height}`).selectAll('*').remove();

  const data = DASHBOARD_DATA.year_trend.filter(d=>d.release_year>=state.yearMin && d.release_year<=state.yearMax);

  const x = d3.scaleBand().domain(data.map(d=>d.release_year)).range([margin.left, width-margin.right]).padding(0.35);
  const yReleases = d3.scaleLinear().domain([0, d3.max(data,d=>d.releases)||1]).nice().range([height-margin.bottom, margin.top]);
  const yPrice = d3.scaleLinear().domain([0, d3.max(data,d=>d.avg_price)||1]).nice().range([height-margin.bottom, margin.top]);

  svgEl.append('g').attr('class','grid-y')
    .selectAll('line').data(yReleases.ticks(5)).join('line')
    .attr('x1',margin.left).attr('x2',width-margin.right)
    .attr('y1',d=>yReleases(d)).attr('y2',d=>yReleases(d));

  svgEl.append('g').attr('class','axis').attr('transform',`translate(0,${height-margin.bottom})`)
    .call(d3.axisBottom(x).tickValues(x.domain().filter((d,i)=>i%2===0)));
  svgEl.append('g').attr('class','axis').attr('transform',`translate(${margin.left},0)`)
    .call(d3.axisLeft(yReleases).ticks(5));
  svgEl.append('g').attr('class','axis').attr('transform',`translate(${width-margin.right},0)`)
    .call(d3.axisRight(yPrice).ticks(5));

  svgEl.selectAll('.bar-price').data(data).join('rect')
    .attr('class','bar bar-price')
    .attr('x', d=>x(d.release_year)).attr('width', x.bandwidth())
    .attr('y', d=>yPrice(d.avg_price)).attr('height', d=>height-margin.bottom-yPrice(d.avg_price))
    .attr('fill', '#2c3450')
    .on('mousemove', (evt,d)=>{ moveTip(evt); showTip(`<strong>${d.release_year}</strong><div class="row">Avg price: ${fmtPrice(d.avg_price)}</div><div class="row">Releases: ${d.releases}</div>`, evt); })
    .on('mouseleave', hideTip);

  const line = d3.line().x(d=>x(d.release_year)+x.bandwidth()/2).y(d=>yReleases(d.releases)).curve(d3.curveMonotoneX);
  svgEl.append('path').datum(data).attr('d', line).attr('fill','none').attr('stroke','var(--accent-cyan)').attr('stroke-width',2.5);
  svgEl.selectAll('.dot-line').data(data).join('circle')
    .attr('class','dot-line').attr('r',3.5)
    .attr('cx', d=>x(d.release_year)+x.bandwidth()/2).attr('cy', d=>yReleases(d.releases))
    .attr('fill','var(--accent-cyan)')
    .on('mousemove', (evt,d)=>{ moveTip(evt); showTip(`<strong>${d.release_year}</strong><div class="row">Releases: ${d.releases}</div><div class="row">Avg review: ${d.avg_review_pct??'–'}%</div>`, evt); })
    .on('mouseleave', hideTip);

  svgEl.append('text').attr('x',width-margin.right).attr('y',margin.top-6).attr('text-anchor','end').attr('fill','#2c3450').attr('font-size',11).text('■ avg price ($, right axis)');
  svgEl.append('text').attr('x',margin.left).attr('y',margin.top-6).attr('fill','var(--accent-cyan)').attr('font-size',11).text('● releases (left axis)');
}

/* ============================================================
   GENRE BAR CHART (cross-filter driver + drill-down)
   ============================================================ */
function renderGenreBar(){
  const svgEl = d3.select('#genreBarChart');
  const width = svgEl.node().parentNode.clientWidth;
  const height = 320;
  const margin = {top:10,right:16,bottom:70,left:46};
  svgEl.attr('viewBox',`0 0 ${width} ${height}`).selectAll('*').remove();

  const games = GAMES_DATA.filter(g=> g.year>=state.yearMin && g.year<=state.yearMax && g.price<=state.priceMax);
  const counts = DASHBOARD_DATA.top_genres.map(g=>({
    genre:g, count: games.filter(d=>d.genre===g).length
  })).sort((a,b)=>b.count-a.count);

  const x = d3.scaleBand().domain(counts.map(d=>d.genre)).range([margin.left,width-margin.right]).padding(0.28);
  const y = d3.scaleLinear().domain([0, d3.max(counts,d=>d.count)||1]).nice().range([height-margin.bottom, margin.top]);

  svgEl.append('g').attr('class','axis').attr('transform',`translate(0,${height-margin.bottom})`)
    .call(d3.axisBottom(x)).selectAll('text').attr('transform','rotate(-32)').style('text-anchor','end');
  svgEl.append('g').attr('class','axis').attr('transform',`translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(5));

  svgEl.selectAll('.bar').data(counts).join('rect')
    .attr('class', d=> 'bar' + (state.activeGenres.has(d.genre)?'':' dim') + (state.hoverGenre===d.genre?' selected':''))
    .attr('x', d=>x(d.genre)).attr('width', x.bandwidth())
    .attr('y', d=>y(d.count)).attr('height', d=>height-margin.bottom-y(d.count))
    .attr('fill', d=>genreColor(d.genre))
    .on('mousemove', (evt,d)=>{ moveTip(evt); showTip(`<strong>${d.genre}</strong><div class="row">${d.count.toLocaleString()} titles in current filters</div><div class="row">Click to isolate this genre</div>`, evt); state.hoverGenre=d.genre; highlightGenre(d.genre); })
    .on('mouseleave', ()=>{ hideTip(); state.hoverGenre=null; highlightGenre(null); })
    .on('click', (evt,d)=>{
      if(state.activeGenres.size===1 && state.activeGenres.has(d.genre)){
        state.activeGenres = new Set(DASHBOARD_DATA.top_genres);
      } else {
        state.activeGenres = new Set([d.genre]);
      }
      genreChipsEl.selectAll('.genre-chip').classed('active', g=>state.activeGenres.has(g));
      renderAll();
    });
}

function highlightGenre(genre){
  d3.selectAll('.dot').classed('dim', d=> genre && d.genre!==genre);
  d3.selectAll('.heat-cell').classed('dim', d=> genre && d.genre!==genre);
  d3.selectAll('.pc-line').classed('dim', d=> genre && d.genre!==genre);
}

/* ============================================================
   SCATTER: Price vs Review % (zoom + pan)
   ============================================================ */
let scatterZoomTransform = d3.zoomIdentity;
function renderScatter(){
  const svgEl = d3.select('#scatterChart');
  const width = svgEl.node().parentNode.clientWidth;
  const height = 320;
  const margin = {top:14,right:16,bottom:34,left:44};
  svgEl.attr('viewBox',`0 0 ${width} ${height}`).selectAll('*').remove();

  const games = filteredGames().filter(d=>d.review_pct!=null).slice(0, 1200);

  const x = d3.scaleLinear().domain([0, d3.max(games,d=>d.price)||70]).nice().range([margin.left, width-margin.right]);
  const y = d3.scaleLinear().domain([0,100]).range([height-margin.bottom, margin.top]);
  const r = d3.scaleSqrt().domain([0, d3.max(games,d=>d.recommendations)||1]).range([2,11]);

  const gx = svgEl.append('g').attr('class','axis').attr('transform',`translate(0,${height-margin.bottom})`).call(d3.axisBottom(x).ticks(6).tickFormat(d=>'$'+d));
  const gy = svgEl.append('g').attr('class','axis').attr('transform',`translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(5).tickFormat(d=>d+'%'));

  const clipId = 'scatter-clip';
  svgEl.append('clipPath').attr('id',clipId).append('rect')
    .attr('x',margin.left).attr('y',margin.top).attr('width',width-margin.left-margin.right).attr('height',height-margin.top-margin.bottom);

  const plot = svgEl.append('g').attr('clip-path',`url(#${clipId})`);
  const dots = plot.append('g');

  function draw(zx, zy){
    dots.selectAll('.dot').data(games, d=>d.name).join('circle')
      .attr('class', d=> 'dot' + (state.activeGenres.has(d.genre)?'':' dim'))
      .attr('cx', d=>zx(d.price)).attr('cy', d=>zy(d.review_pct))
      .attr('r', d=>r(d.recommendations)||2.5)
      .attr('fill', d=>genreColor(d.genre)).attr('fill-opacity',0.65)
      .on('mousemove', (evt,d)=>{ moveTip(evt); showTip(`<strong>${d.name}</strong><div class="row">${d.genre} · ${d.year}</div><div class="row">${fmtPrice(d.price)} · ${d.review_pct}% positive</div><div class="row">${fmtNum(d.recommendations)} recommendations</div>`, evt); highlightGenre(d.genre); })
      .on('mouseleave', ()=>{ hideTip(); highlightGenre(null); })
      .on('click', (evt,d)=> selectGame(d));
  }
  draw(x,y);

  const zoom = d3.zoom().scaleExtent([1,12]).translateExtent([[margin.left,margin.top],[width-margin.right,height-margin.bottom]])
    .on('zoom', (evt)=>{
      const zx = evt.transform.rescaleX(x);
      const zy = evt.transform.rescaleY(y);
      gx.call(d3.axisBottom(zx).ticks(6).tickFormat(d=>'$'+Math.round(d)));
      gy.call(d3.axisLeft(zy).ticks(5).tickFormat(d=>d+'%'));
      draw(zx, zy);
    });
  svgEl.call(zoom);

  svgEl.append('rect').attr('x',margin.left).attr('y',margin.top).attr('width',width-margin.left-margin.right).attr('height',height-margin.top-margin.bottom)
    .attr('fill','transparent').attr('pointer-events','none');
}

/* ============================================================
   HEATMAP — Genre × Year (advanced viz #1, drill-down)
   ============================================================ */
function renderHeatmap(){
  const svgEl = d3.select('#heatmapChart');
  const width = svgEl.node().parentNode.clientWidth;
  const height = 360;
  const margin = {top:10,right:16,bottom:34,left:110};
  svgEl.attr('viewBox',`0 0 ${width} ${height}`).selectAll('*').remove();

  const years = d3.range(state.yearMin<2010?2010:state.yearMin, Math.min(state.yearMax,2026)+1);
  const genres = DASHBOARD_DATA.top_genres;
  const data = DASHBOARD_DATA.heatmap.filter(d=>years.includes(d.year));
  const maxCount = d3.max(data,d=>d.count)||1;

  const x = d3.scaleBand().domain(years).range([margin.left, width-margin.right]).padding(0.06);
  const y = d3.scaleBand().domain(genres).range([margin.top, height-margin.bottom]).padding(0.1);
  // 4 discrete purple shades, using only the darker/more-saturated half of the
  // scale (t = 0.45–0.95) so there's no near-white bucket to wash out.
  const HEAT_COLORS = [0.45, 0.62, 0.79, 0.96].map(t => d3.interpolatePurples(t));
  const color = d3.scaleQuantize().domain([0, maxCount]).range(HEAT_COLORS);

  svgEl.append('g').attr('class','axis').attr('transform',`translate(0,${height-margin.bottom})`)
    .call(d3.axisBottom(x).tickValues(years.filter((d,i)=>i%2===0)));
  svgEl.append('g').attr('class','axis').attr('transform',`translate(${margin.left},0)`).call(d3.axisLeft(y));

  svgEl.selectAll('.heat-cell').data(data).join('rect')
    .attr('class', d=>'heat-cell' + (!state.activeGenres.has(d.genre)?' dim':'') + (state.selectedCell && (state.selectedCell.genre!==d.genre || state.selectedCell.year!==d.year) ? ' dim':''))
    .attr('x', d=>x(d.year)).attr('width', x.bandwidth())
    .attr('y', d=>y(d.genre)).attr('height', y.bandwidth())
    .attr('fill', d=>color(d.count))
    .on('mousemove',(evt,d)=>{ moveTip(evt); showTip(`<strong>${d.genre} · ${d.year}</strong><div class="row">${d.count.toLocaleString()} titles released</div><div class="row">Click to drill into the table</div>`, evt); highlightGenre(d.genre); })
    .on('mouseleave', ()=>{ hideTip(); highlightGenre(null); })
    .on('click', (evt,d)=>{
      state.selectedCell = (state.selectedCell && state.selectedCell.genre===d.genre && state.selectedCell.year===d.year) ? null : {genre:d.genre, year:d.year};
      if(state.selectedCell && !state.activeGenres.has(d.genre)){
        state.activeGenres.add(d.genre);
        genreChipsEl.selectAll('.genre-chip').classed('active', g=>state.activeGenres.has(g));
      }
      renderAll();
      const tc = document.querySelector('#tableCount');
      if(tc && tc.scrollIntoView) tc.scrollIntoView({behavior:'smooth', block:'center'});
    });

  renderHeatmapLegend(maxCount, HEAT_COLORS);
}

function renderHeatmapLegend(maxCount, heatColors){
  const el = document.getElementById('heatmapLegend');
  if(!el) return;
  const edges = [0, maxCount/4, maxCount/2, maxCount*3/4, maxCount];
  let swatches = '';
  for(let i=0;i<4;i++){
    swatches += `<div class="legend-swatch" style="background:${heatColors[i]}" title="${Math.round(edges[i]).toLocaleString()}–${Math.round(edges[i+1]).toLocaleString()}"></div>`;
  }
  el.innerHTML = `
    <span class="legend-label">Fewer releases</span>
    <div class="legend-gradient">${swatches}</div>
    <span class="legend-label">More releases (up to ${maxCount.toLocaleString()})</span>
  `;
}

/* ============================================================
   PARALLEL COORDINATES — genre profiles (advanced viz #2)
   ============================================================ */
function renderParcoord(){
  const svgEl = d3.select('#parcoordChart');
  const width = svgEl.node().parentNode.clientWidth;
  const height = 320;
  const margin = {top:26,right:40,bottom:20,left:40};
  svgEl.attr('viewBox',`0 0 ${width} ${height}`).selectAll('*').remove();

  const dims = [
    {key:'avg_price', label:'Avg Price'},
    {key:'avg_review_pct', label:'Review %'},
    {key:'avg_metacritic', label:'Metacritic'},
    {key:'avg_playtime', label:'Avg Playtime'},
    {key:'avg_owners', label:'Est. Owners'},
  ];
  const data = DASHBOARD_DATA.genre_stats;

  const y = {};
  dims.forEach(d=>{
    y[d.key] = d3.scaleLinear().domain(d3.extent(data, r=>r[d.key])).range([height-margin.bottom, margin.top]);
  });
  const x = d3.scalePoint().domain(dims.map(d=>d.key)).range([margin.left, width-margin.right]);

  function pathFor(row){
    return d3.line()(dims.map(d=>[x(d.key), y[d.key](row[d.key])]));
  }

  svgEl.selectAll('.pc-line').data(data).join('path')
    .attr('class', d=>'pc-line' + (!state.activeGenres.has(d.genre)?' dim':''))
    .attr('d', pathFor)
    .attr('stroke', d=>genreColor(d.genre))
    .on('mousemove', (evt,d)=>{
      moveTip(evt);
      showTip(`<strong>${d.genre}</strong><div class="row">Avg price: ${fmtPrice(d.avg_price)}</div><div class="row">Review: ${d.avg_review_pct}%</div><div class="row">Metacritic: ${d.avg_metacritic}</div><div class="row">Avg playtime: ${fmtNum(d.avg_playtime)} min</div><div class="row">Est. owners: ${fmtNum(d.avg_owners)}</div>`, evt);
      d3.selectAll('.pc-line').classed('hovered', l=>l.genre===d.genre);
      highlightGenre(d.genre);
    })
    .on('mouseleave', ()=>{ hideTip(); d3.selectAll('.pc-line').classed('hovered',false); highlightGenre(null); })
    .on('click', (evt,d)=>{
      state.activeGenres = state.activeGenres.size===1 && state.activeGenres.has(d.genre) ? new Set(DASHBOARD_DATA.top_genres) : new Set([d.genre]);
      genreChipsEl.selectAll('.genre-chip').classed('active', g=>state.activeGenres.has(g));
      renderAll();
    });

  svgEl.selectAll('.pc-axis').data(dims).join('g')
    .attr('class','pc-axis')
    .attr('transform', d=>`translate(${x(d.key)},0)`)
    .each(function(d){ d3.select(this).call(d3.axisLeft(y[d.key]).ticks(4).tickFormat(v=>fmtNum(v))); })
    .append('text')
    .attr('y', margin.top-10).attr('text-anchor','middle').attr('fill','var(--text-primary)').attr('font-size',11.5).attr('font-family','var(--font-display)')
    .text(d=>d.label);

  const legend = d3.select('#parcoordLegend');
  legend.selectAll('.legend-item').data(DASHBOARD_DATA.top_genres).join('span')
    .attr('class','legend-item')
    .html(d=>`<span class="swatch" style="background:${genreColor(d)}"></span>${d}`);
}

/* ============================================================
   TABLE — dynamic search, sort, drill-down
   ============================================================ */
function renderTable(){
  let games = filteredGames();
  if(state.selectedCell){
    games = games.filter(g=>g.genre===state.selectedCell.genre && g.year===state.selectedCell.year);
  }
  games = games.slice().sort((a,b)=>{
    const av=a[state.sortKey], bv=b[state.sortKey];
    if(typeof av === 'string') return av.localeCompare(bv)*state.sortDir;
    return ((av??-Infinity)-(bv??-Infinity))*state.sortDir;
  });

  d3.select('#tableCount').text(
    (state.selectedCell? `Drilled into ${state.selectedCell.genre} · ${state.selectedCell.year} — `:'') +
    games.length.toLocaleString()+' titles shown (max 300 rendered)'
  );

  const rows = games.slice(0,300);
  const tbody = d3.select('#tableBody');
  const tr = tbody.selectAll('tr').data(rows, d=>d.name);
  tr.exit().remove();
  const trEnter = tr.enter().append('tr');
  trEnter.merge(tr)
    .attr('class', d=> state.selectedGame===d.name ? 'selected':'')
    .html(d=>`
      <td>${gameLogoImg(d)}</td>
      <td>${d.name}</td>
      <td>${d.year??'–'}</td>
      <td><span style="color:${genreColor(d.genre)}">●</span> ${d.genre}</td>
      <td>${fmtPrice(d.price)}</td>
      <td>${d.review_pct!=null? `<span class="pct-pill" style="background:${reviewColor(d.review_pct)}22;color:${reviewColor(d.review_pct)}">${d.review_pct}%</span>`:'–'}</td>
      <td>${fmtNum(d.recommendations)}</td>
    `)
    .on('click', (evt,d)=> selectGame(d));
}
function gameLogoImg(d){
  if(!d.appid) return `<div class="game-logo game-logo-fallback">🎮</div>`;
  const url = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.appid}/capsule_231x87.jpg`;
  return `<img class="game-logo" src="${url}" alt="" loading="lazy" onerror="this.outerHTML='<div class=&quot;game-logo game-logo-fallback&quot;>🎮</div>'">`;
}
function reviewColor(p){
  if(p>=80) return '#6bd98f';
  if(p>=50) return '#ffb84d';
  return '#ff5fa2';
}
function selectGame(d){
  state.selectedGame = d.name;
  renderTable();
  const card = d3.select('#detailCard').classed('show', true);
  d3.select('#detailName').text(d.name);
  const fields = [
    ['Genre', d.genre], ['Year', d.year], ['Developer', d.developer||'–'],
    ['Price', fmtPrice(d.price)], ['Review %', d.review_pct!=null? d.review_pct+'%':'–'],
    ['Metacritic', d.metacritic??'–'], ['Recommendations', fmtNum(d.recommendations)],
    ['Est. Owners', fmtNum(d.owners_mid)], ['Avg Playtime', fmtNum(d.avg_playtime)+' min'],
    ['Platforms', d.platforms.join(', ')||'–'],
  ];
  d3.select('#detailGrid').html(fields.map(([k,v])=>`<div><span class="k">${k}</span>${v}</div>`).join(''));
}
d3.selectAll('thead th').on('click', function(){
  const key = d3.select(this).attr('data-key');
  if(!key) return; // logo column has no sort key
  if(state.sortKey===key) state.sortDir *= -1; else { state.sortKey=key; state.sortDir=-1; }
  renderTable();
});
d3.select('#searchBox').on('input', function(){
  state.search = this.value.trim().toLowerCase();
  state.selectedCell = null;
  renderTable();
  d3.select('#tableCount');
});

/* ============================================================
   TIMELINE — project progress (last 5 months)
   ============================================================ */
function renderTimeline(){
  // sequential, non-overlapping phases so bars sit cleanly on one straight line
  const phases = [
    {name:'Project Initiation', start:'2026-03-01', end:'2026-03-14', color:'#4cd9e0'},
    {name:'Data Collection', start:'2026-03-15', end:'2026-04-04', color:'#9d7bff'},
    {name:'Data Cleaning', start:'2026-04-05', end:'2026-04-25', color:'#ff5fa2'},
    {name:'Dashboard Development', start:'2026-04-26', end:'2026-06-07', color:'#ffb84d'},
    {name:'Testing & Validation', start:'2026-06-08', end:'2026-07-05', color:'#6bd98f'},
    {name:'Deployment / Presentation', start:'2026-07-06', end:'2026-07-22', color:'#5f9eff'},
  ];
  const parse = d3.timeParse('%Y-%m-%d');
  phases.forEach(p=>{ p.s = parse(p.start); p.e = parse(p.end); });

  const track = d3.select('#timelineTrack');
  const width = Math.max(track.node().clientWidth || 900, 1000);
  track.style('min-width', width+'px');
  const domain = [parse('2026-03-01'), parse('2026-07-22')];
  const x = d3.scaleTime().domain(domain).range([10, width-10]);

  track.selectAll('*').remove();

  const barTop = 62;
  track.append('div').attr('class','tl-axis-line').style('top', (barTop+7)+'px');

  phases.forEach((p,i)=>{
    const band = i % 2; // alternate label/date height so neighboring text never collides
    const labelTop = band===0 ? 26 : 4;
    const dateTop = band===0 ? 100 : 122;
    track.append('div').attr('class','tl-phase-label').style('left', x(p.s)+'px').style('top', labelTop+'px').style('color', p.color).text(p.name);
    track.append('div').attr('class','tl-phase').style('left', x(p.s)+'px').style('width', Math.max(4,x(p.e)-x(p.s))+'px').style('top', barTop+'px').style('background', p.color)
      .on('mousemove',(evt)=>{ moveTip(evt); showTip(`<strong>${p.name}</strong><div class="row">${p.start} → ${p.end}</div>`, evt); })
      .on('mouseleave', hideTip);
    track.append('div').attr('class','tl-phase-date').style('left', x(p.s)+'px').style('top', dateTop+'px')
      .text(d3.timeFormat('%b %d')(p.s)+' – '+d3.timeFormat('%b %d')(p.e));
  });
  track.style('height', '150px');
}

/* ============================================================
   EXPLORER (child) VIEW — icon browsing → cover-art tile drill-in
   ============================================================ */
const genreEmoji = {Action:'💥',Adventure:'🗺️',Casual:'🎲',Indie:'🌟',Simulation:'🏗️',RPG:'🐉',Strategy:'♟️','Free To Play':'🎁',Racing:'🏎️',Utilities:'🛠️'};

function starRating(pct){
  if(pct==null) return '<span class="star-rating">no ratings yet</span>';
  const stars = Math.max(0, Math.min(5, Math.round(pct/20))); // 0–100% -> 0–5 stars
  let html = '';
  for(let i=0;i<5;i++) html += i<stars ? '★' : '<span class="empty">★</span>';
  return `<span class="star-rating">${html}</span>`;
}

function renderExplorer(){
  renderExplorerCategories();
}

function renderExplorerCategories(){
  const cards = DASHBOARD_DATA.genre_stats.map(g=>({genre:g.genre, count:g.count}));
  d3.select('#explorerGrid').selectAll('.explorer-card').data(cards).join('div')
    .attr('class','explorer-card')
    .html(d=>`<div class="emoji">${genreEmoji[d.genre]||'🎮'}</div><div class="name">${d.genre}</div><div class="count">${fmtNum(d.count)} games</div>`)
    .on('click', (evt,d)=> openExplorerGenre(d.genre));
}

function openExplorerGenre(genre){
  d3.select('#explorerCategoryView').classed('hide', true);
  d3.select('#explorerTileView').classed('hide', false);
  d3.select('#explorerTileTitle').text(`${genreEmoji[genre]||'🎮'} ${genre} games`);

  const tiles = (typeof COVERS_DATA !== 'undefined' ? COVERS_DATA : []).filter(d=>d.genre===genre);
  d3.select('#explorerTiles').selectAll('.explorer-tile').data(tiles, d=>d.name).join('div')
    .attr('class','explorer-tile')
    .html(d=>`
      <img src="${d.image}" alt="${d.name}" loading="lazy">
      <div class="tile-body">
        <div class="tile-name">${d.name}</div>
        ${starRating(d.review_pct)}
        <div class="tile-price">${d.price===0 ? 'Free' : '$'+d.price.toFixed(2)}</div>
      </div>`)
    .on('click', (evt,d)=>{
      showTip(`<strong>${d.name}</strong><div class="row">${d.review_pct!=null ? d.review_pct+'% positive reviews' : 'No reviews yet'}</div>`, evt);
      setTimeout(hideTip, 2000);
    });
}

d3.select('#explorerBackBtn').on('click', ()=>{
  d3.select('#explorerTileView').classed('hide', true);
  d3.select('#explorerCategoryView').classed('hide', false);
});



/* ============================================================
   MASTER RENDER
   ============================================================ */
function renderAll(){
  renderKPIs();
  renderYearTrend();
  renderGenreBar();
  renderScatter();
  renderHeatmap();
  renderParcoord();
  renderTable();
  renderTimeline();
}

/* ============================================================
   DATA LOADING — reads games_clean.json (a cleaned, full-population
   export of games.csv — see export_slim_json.py) and builds every
   aggregate this dashboard needs, entirely in the browser.
   NOTE: fetching a local file requires a real HTTP origin — opening
   this file directly via file:// will be blocked by the browser's
   CORS rules. Serve the folder (VS Code "Live Server", or
   `python -m http.server` in this folder) and open it over http://.
   ============================================================ */
function round1(n){ return (n==null || isNaN(n)) ? null : Math.round(n*10)/10; }
function round2(n){ return (n==null || isNaN(n)) ? null : Math.round(n*100)/100; }

function buildDatasets(raw){
  const rows = raw.map(d=>{
    const positive = +d.positive || 0;
    const negative = +d.negative || 0;
    const total_reviews = positive + negative;
    return {
      appid: d.appid ? +d.appid : null,
      name: d.name,
      year: d.year ? +d.year : null,
      primary_genre: d.primary_genre || 'Unknown',
      genreArr: d.genres ? d.genres.split('|') : [],
      price: +d.price || 0,
      metacritic: +d.metacritic || 0,
      positive, negative, total_reviews,
      review_pct: total_reviews>0 ? round1(positive/total_reviews*100) : null,
      recommendations: +d.recommendations || 0,
      owners_mid: +d.owners_mid || 0,
      avg_playtime: +d.avg_playtime || 0,
      platformArr: d.platforms ? d.platforms.split('|') : [],
      developer: d.developer || '',
    };
  });

  // ---- top genres (exclude Unknown) ----
  const genreCounts = d3.rollup(rows, v=>v.length, d=>d.primary_genre);
  const topGenres = Array.from(genreCounts, ([genre,count])=>({genre,count}))
    .filter(d=>d.genre && d.genre!=='Unknown')
    .sort((a,b)=>b.count-a.count)
    .slice(0,10)
    .map(d=>d.genre);
  genreColor.domain(topGenres);

  // ---- KPIs ----
  const yearMinData = d3.min(rows, d=>d.year);
  const yearMaxData = d3.max(rows, d=>d.year);
  const reviewed = rows.filter(d=>d.total_reviews>0);
  const kpi = {
    total_games: rows.length,
    total_genres: new Set(rows.map(d=>d.primary_genre)).size,
    avg_price: round2(d3.mean(rows, d=>d.price)),
    free_games_pct: round1(rows.filter(d=>d.price===0).length/rows.length*100),
    total_recommendations: d3.sum(rows, d=>d.recommendations),
    avg_review_pct: round1(d3.mean(reviewed, d=>d.review_pct)),
    total_estimated_owners: d3.sum(rows, d=>d.owners_mid),
    year_min: yearMinData, year_max: yearMaxData,
    windows_pct: round1(rows.filter(d=>d.platformArr.includes('Windows')).length/rows.length*100),
    mac_pct: round1(rows.filter(d=>d.platformArr.includes('Mac')).length/rows.length*100),
    linux_pct: round1(rows.filter(d=>d.platformArr.includes('Linux')).length/rows.length*100),
  };

  // ---- year trend (2006–2026) ----
  const yearRows = rows.filter(d=>d.year>=2006 && d.year<=2026);
  const yearGroups = d3.rollup(yearRows, v=>({
    releases: v.length,
    avg_price: round2(d3.mean(v,d=>d.price)),
    avg_review_pct: round1(d3.mean(v.filter(d=>d.total_reviews>0), d=>d.review_pct)),
    avg_playtime: round1(d3.mean(v,d=>d.avg_playtime)),
    total_recommendations: d3.sum(v,d=>d.recommendations),
  }), d=>d.year);
  const yearTrend = Array.from(yearGroups, ([release_year,vals])=>({release_year, ...vals}))
    .sort((a,b)=>a.release_year-b.release_year);

  // ---- genre stats (top genres only) ----
  const genreRows = rows.filter(d=>topGenres.includes(d.primary_genre));
  const genreGroups = d3.rollup(genreRows, v=>({
    count: v.length,
    avg_price: round2(d3.mean(v,d=>d.price)),
    avg_review_pct: round1(d3.mean(v.filter(d=>d.total_reviews>0), d=>d.review_pct)),
    avg_metacritic: round2(d3.mean(v,d=>d.metacritic)),
    avg_playtime: round2(d3.mean(v,d=>d.avg_playtime)),
    avg_owners: round2(d3.mean(v,d=>d.owners_mid)),
    total_recommendations: d3.sum(v,d=>d.recommendations),
  }), d=>d.primary_genre);
  const genreStats = Array.from(genreGroups, ([genre,vals])=>({genre,...vals}))
    .sort((a,b)=>b.count-a.count);

  // ---- heatmap: top genres × years 2010–2026 ----
  const heatRows = genreRows.filter(d=>d.year>=2010 && d.year<=2026);
  const heatGroups = d3.rollup(heatRows, v=>v.length, d=>d.primary_genre, d=>d.year);
  const heatmap = [];
  heatGroups.forEach((yearsMap, genre)=> yearsMap.forEach((count, year)=> heatmap.push({genre, year, count})));

  DASHBOARD_DATA = { kpi, year_trend: yearTrend, genre_stats: genreStats, heatmap, top_genres: topGenres };

  // ---- full-population game list, field names matching the render functions ----
  GAMES_DATA = rows.map(d=>({
    appid: d.appid, name: d.name, year: d.year, genre: d.primary_genre, genres: d.genreArr,
    price: d.price, metacritic: d.metacritic>0 ? d.metacritic : null,
    review_pct: d.review_pct, total_reviews: d.total_reviews,
    recommendations: d.recommendations, owners_mid: d.owners_mid,
    avg_playtime: d.avg_playtime, platforms: d.platformArr, developer: d.developer,
  }));

  state.activeGenres = new Set(topGenres);
  state.yearMin = Math.max(2010, yearMinData);
  state.yearMax = yearMaxData;
}

function loadData(){
  d3.json('games_clean.json').then(rows => {
    buildDatasets(rows);
    initFilterUI();
    renderAll();
    renderExplorer();
    d3.select('#loadingOverlay').style('display','none');
  }).catch(err => {
    console.error(err);
    d3.select('#loadingOverlay').html(`
      <div class="load-error">
        <h3>Couldn't load <code>games_clean.json</code></h3>
        <p>Browsers block local pages from reading files over <code>file://</code> — this needs to be served over http.</p>
        <p><b>Fix:</b> in VS Code, install the "Live Server" extension, right-click <code>index.html</code> → "Open with Live Server". Or run <code>python -m http.server</code> in this folder and open <code>http://localhost:8000</code>.</p>
        <p style="margin-top:10px; color:var(--text-muted);">If this box never appears and nothing shows up in DevTools → Network for games_clean.json at all, the problem is earlier: <code>d3.min.js</code> failed to load (check DevTools → Console for a red error, and confirm <code>d3.min.js</code> sits in this same folder).</p>
      </div>`);
  });
}
loadData();
window.addEventListener('resize', ()=>{
  if(!DASHBOARD_DATA) return;
  renderAll();
  if(document.body.classList.contains('mode-explorer')) renderExplorer();
});
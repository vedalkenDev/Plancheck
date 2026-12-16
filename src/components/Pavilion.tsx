import { iso, pathOf, type Point3 } from "./iso/iso-kit";

// Axonometric drawing in metres. The roof separates from the columns on the same axis.
const camera = { origin: [246, 244] as [number, number], scale: 31, azimuth: 48, elevation: 26 };
const project = (p: Point3) => iso(p, camera);
const line = (...points: Point3[]) => pathOf(points.map(project));
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);

function block(x: number, y: number, z: number, w: number, d: number, h: number) {
  const r = x + w, b = y + d, t = z + h;
  return <g>
    <path fill="var(--pc-face)" d={line([x,b,z],[r,b,z],[r,b,t],[x,b,t])+"Z"}/>
    <path fill="var(--pc-side)" d={line([r,b,z],[r,y,z],[r,y,t],[r,b,t])+"Z"}/>
    <path fill="var(--pc-top)" d={line([x,y,t],[r,y,t],[r,b,t],[x,b,t])+"Z"}/>
  </g>;
}

function Dimension({ start, end, value }: { start: Point3; end: Point3; value: string }) {
  const [x, y] = project(start), [u, v] = project(end);
  const angle = Math.atan2(v-y,u-x) * 180 / Math.PI;
  const width = Math.hypot(u-x,v-y);
  return <g transform={`translate(${x} ${y}) rotate(${angle})`} stroke="currentColor">
    <path d={`M-7 0H${width + 7} M-4 5L4 -5 M${width-4} 5l8 -10`}/>
    <text x={width/2} y="-5" fontSize="11" textAnchor="middle" fill="currentColor" stroke="none">{value}</text>
  </g>;
}

const drawing = (
  <svg aria-hidden="true" viewBox="-18 -10 662 594" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1" className="pavilion">
    <g opacity=".33" strokeWidth=".9">
      {[-1,0,3,6,9,12,13].map(x => <path key={x} d={line([x,-2,0],[x,10.3,0])}/>)}
      {[-1,0,4,8,9].map(y => <path key={y} d={line([-1.8,y,0],[14.2,y,0])}/>)}
    </g>
    <g color="var(--primary)">
      <Dimension start={[0,9.55,0]} end={[12,9.55,0]} value="12 000"/>
      <Dimension start={[13.5,8,0]} end={[13.5,0,0]} value="8 000"/>
    </g>
    <g strokeWidth=".85">
      {block(0,0,-.35,12,8,.35)}
      <path opacity=".35" d={sequence(23).map(i => line([i*.5+.5,0,0],[i*.5+.5,8,0])).join("")}/>
      <path opacity=".35" d={sequence(15).map(i => line([0,i*.5+.5,0],[12,i*.5+.5,0])).join("")}/>
      {block(.75,.75,0,10.5,.22,3)}
      {block(.75,.97,0,.22,5.8,3)}
      {block(4.6,1,0,.2,2,3)}
      {block(.97,4,0,3.83,.2,3)}
      {block(4.6,4.2,0,.2,2.56,3)}
      {block(6,1,0,2.2,2.2,2.8)}
      {block(6.28,1.28,2.8,1.64,1.64,.1)}
      {block(6.1,4.7,0,3,1,.88)}
      {block(5.99,4.6,.88,3.22,1.2,.09)}
      <g fill="var(--pc-glass)">
        <path d={line([.9,6.7,0],[11.1,6.7,0],[11.1,6.7,3],[.9,6.7,3])+"Z"}/>
        <path d={line([11.1,.97,0],[11.1,6.7,0],[11.1,6.7,3],[11.1,.97,3])+"Z"}/>
      </g>
      {sequence(9).map(i => <g key={i}>{block(.85+i*1.27,6.7,0,.085,.12,3)}</g>)}
      {sequence(5).map(i => <g key={i}>{block(11.1,.96+i*1.14,0,.12,.085,3)}</g>)}
      {block(.85,6.7,2.88,10.36,.12,.12)}
      {block(11.1,.96,2.88,.12,5.74,.12)}
      {sequence(14).map(i => <g key={i}>{block(1+i*.265,6.91,0,.075,.34,3)}</g>)}
      {[.9,5.96,10.98].map(x => <g key={x}>{block(x,7.38,0,.14,.14,3)}</g>)}
      {sequence(3).map(i => <g key={i}>{block(6.5,8+i*.32,-.54,3.6,.32,.54-.18*i)}</g>)}
    </g>
    <g stroke="var(--primary)" strokeDasharray="3 4" opacity=".8">
      {[[0,0],[12,0],[12,8],[0,8],[6,8]].map(([x,y]) =>
        <path key={x+"-"+y} d={line([x,y,0],[x,y,6.7])}/>)}
    </g>
    <g className="pavilion-roof">
      {block(0,0,3,12,8,.32)}
      <path opacity=".42" strokeWidth=".75" d={sequence(39).map(i=>line([.3+i*.3,0,3.32],[.3+i*.3,8,3.32])).join("")}/>
      {block(0,0,3.32,12,.1,.12)}
      {block(0,.1,3.32,.1,7.9,.12)}
      {block(11.9,.1,3.32,.1,7.9,.12)}
      {block(.1,7.9,3.32,11.8,.1,.12)}
      <g stroke="var(--primary)">
        {block(5.85,.85,3.32,2.5,2.5,.14)}
        <path fill="var(--pc-glass)" d={line([6,1,3.46],[8.2,1,3.46],[8.2,3.2,3.46],[6,3.2,3.46])+"Z"}/>
        <path d={line([7.1,1,3.46],[7.1,3.2,3.46])}/>
      </g>
    </g>
  </svg>
);

export function Pavilion() {
  return drawing;
}

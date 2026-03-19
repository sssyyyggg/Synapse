import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { DUMMY_NOTES } from '../../shared/mocks/workspaceData';

interface RelatedNotesGraphViewProps {
  nodeId: string;
  onBack: () => void;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  isCenter: boolean;
  title: string;
  animal?: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

const RelatedNotesGraphView: React.FC<RelatedNotesGraphViewProps> = ({ nodeId, onBack }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    d3.select(containerRef.current).select("svg").remove();

    // Generate dummy data
    const centerNote = DUMMY_NOTES.find(n => n.id === nodeId);
    const centerTitle = centerNote ? centerNote.title : 'My Note';
    const nodes: GraphNode[] = [{ id: nodeId, isCenter: true, title: centerTitle }];
    
    const animals = ['🐕', '🐎', '🐇', '🐅', '🐆', '🦌', '🦊', '🐺'];
    for (let i = 1; i <= 25; i++) {
       const randomAnimal = animals[Math.floor(Math.random() * animals.length)];
       nodes.push({ id: `rel-${i}`, isCenter: false, title: `Public Note ${i}`, animal: randomAnimal });
    }

    const links: GraphLink[] = [];
    
    // 1. Nodes 1~15: Directly connected to the center
    for (let i = 1; i <= 15; i++) {
      links.push({ source: `rel-${i}`, target: nodeId });
    }
    
    // 2. Cross links between direct neighbors
    links.push({ source: 'rel-1', target: 'rel-2' });
    links.push({ source: 'rel-3', target: 'rel-4' });
    links.push({ source: 'rel-5', target: 'rel-6' });
    
    // 3. Nodes 16~25: Indirectly connected (center -> A -> B)
    links.push({ source: 'rel-16', target: 'rel-1' });
    links.push({ source: 'rel-17', target: 'rel-2' });
    links.push({ source: 'rel-18', target: 'rel-5' });
    links.push({ source: 'rel-19', target: 'rel-7' });
    links.push({ source: 'rel-20', target: 'rel-19' }); // 3 depth
    links.push({ source: 'rel-21', target: 'rel-10' });
    links.push({ source: 'rel-22', target: 'rel-11' });
    links.push({ source: 'rel-23', target: 'rel-12' });
    links.push({ source: 'rel-24', target: 'rel-16' });
    links.push({ source: 'rel-25', target: 'rel-24' });

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', [0, 0, width, height]);

    const g = svg.append('g');

    // Setup Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });
      
    svg.call(zoom as any);

    // Apply initial zoom out so the widely spread nodes are visible at start
    const initialScale = 0.45; // 45% zoom
    const tx = (width / 2) * (1 - initialScale);
    const ty = (height / 2) * (1 - initialScale);
    svg.call(zoom.transform as any, d3.zoomIdentity.translate(tx, ty).scale(initialScale));

    // Setup Simulation Setup
    // Use larger link distance and stronger repulsive charge to spread nodes out
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(220))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide().radius(d => (d as GraphNode).isCenter ? 75 : 40));

    // Draw Links
    const link = g.append('g')
      .attr('stroke', '#a3a3a3') // gray line
      .attr('stroke-opacity', 0.8)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('stroke-width', 2);

    // Draw Nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
        .attr('class', 'cursor-pointer')
        .call(drag(simulation) as any)
        .on('mouseover', function(_event, d) {
          if (!d.isCenter) {
            d3.select(this).select('.public-title').style('opacity', 1);
          }
        })
        .on('mouseout', function(_event, d) {
          if (!d.isCenter) {
            d3.select(this).select('.public-title').style('opacity', 0);
          }
        });

    // ===== Center Node Elements =====
    const centerGroup = node.filter(d => d.isCenter);
    centerGroup.append('circle')
      .attr('r', 60)
      .attr('fill', '#525252')
      .attr('stroke', '#404040')
      .attr('stroke-width', 3);

    centerGroup.append('text')
      .attr('dy', 85) // below the circle
      .attr('text-anchor', 'middle')
      .text(d => d.title)
      .attr('fill', '#111827')
      .attr('font-size', '16px')
      .attr('font-weight', 'bold');

    // ===== Public Node Elements (Animated Animals) =====
    const publicGroup = node.filter(d => !d.isCenter);
    
    // foreignObject allows embedding HTML inside SVG for pure Tailwind support
    publicGroup.append('foreignObject')
      .attr('x', -20)
      .attr('y', -20)
      .attr('width', 40)
      .attr('height', 40)
      .append('xhtml:div')
      .attr('class', 'w-full h-full flex items-center justify-center text-3xl animate-bounce')
      .text(d => d.animal || '🐕')
      .style('animation-delay', () => `${Math.random() * 1}s`) // Random start delay
      .style('animation-duration', () => `${0.6 + Math.random() * 0.4}s`); // Random speed

    // Public node titles (shown on hover)
    publicGroup.append('text')
      .attr('class', 'public-title')
      .attr('dy', 35) // Below the animal icon
      .attr('text-anchor', 'middle')
      .text(d => d.title.length > 18 ? d.title.substring(0, 18) + '...' : d.title)
      .attr('fill', '#374151')
      .attr('font-size', '12px')
      .attr('font-weight', '600')
      .style('opacity', 0)
      .style('transition', 'opacity 0.2s ease-in-out');

    // Tick update
    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      node
        .attr('transform', d => `translate(${d.x},${d.y})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodeId]);

  function drag(simulation: d3.Simulation<GraphNode, undefined>) {
    return d3.drag<SVGGElement, GraphNode>()
      .on('start', (event) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      })
      .on('drag', (event) => {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      })
      .on('end', (event) => {
        if (!event.active) simulation.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      });
  }

  return (
    <div className="w-full h-full relative bg-white overflow-hidden">
      {/* Container for SVG */}
      <div ref={containerRef} className="w-full h-full absolute inset-0 z-0"></div>
      
      {/* Back Button */}
      <div className="absolute top-4 left-4 z-20">
        <button 
          onClick={onBack}
          className="w-16 h-16 rounded-full bg-[#d4d4d4] flex items-center justify-center shadow-md hover:bg-[#a3a3a3] transition-colors border border-gray-400"
        >
          <svg className="w-8 h-8 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={3}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default RelatedNotesGraphView;

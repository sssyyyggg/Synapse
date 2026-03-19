import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Planet } from 'react-planet';
import type { Note } from '../../shared/mocks/workspaceData';
import { DUMMY_NOTES, DUMMY_LINKS } from '../../shared/mocks/workspaceData';

// Types for D3 simulation
interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  originalData: Note;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

interface WorkspaceGraphViewProps {
  onNoteSelect: (noteId: string) => void;
  onShowRelated: (nodeId: string) => void;
}

const WorkspaceGraphView: React.FC<WorkspaceGraphViewProps> = ({ onNoteSelect, onShowRelated }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetWrapperRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  
  // Refs to mutably track exact coordinates without React re-renders
  const selectedNodeRef = useRef<GraphNode | null>(null);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);
  


  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // Clear previous SVG if any (for hot reloading)
    d3.select(containerRef.current).select("svg").remove();

    // Prepare data
    const nodes: GraphNode[] = DUMMY_NOTES.map(note => ({
      id: note.id,
      title: note.title,
      originalData: note,
    }));
    
    // Copy links so D3 can mutate them safely
    const links: GraphLink[] = DUMMY_LINKS.map(link => ({ ...link }));

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', [0, 0, width, height]);

    // Zoom container
    const g = svg.append('g');

    // Setup Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 4])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
        transformRef.current = event.transform;
        
        // Update planet position if it's open
        if (planetWrapperRef.current && selectedNodeRef.current) {
          const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
          const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
          planetWrapperRef.current.style.left = `${sx - 25}px`;
          planetWrapperRef.current.style.top = `${sy - 25}px`;
          planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
        }
      });
      
    // Type casting because D3 typings for events can be strict
    svg.call(zoom as any);

    // Setup Simulation
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(150))
      .force('charge', d3.forceManyBody().strength(-400))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.015)) // Weak gravity so floating nodes don't fly away
      .force('y', d3.forceY(height / 2).strength(0.015))
      .force('collide', d3.forceCollide().radius(40));

    // Draw Links
    const link = g.append('g')
      .attr('stroke', '#a3a3a3')
      .attr('stroke-opacity', 0.6)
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
        .call(drag(simulation) as any);

    // Node Circles
    node.append('circle')
      .attr('r', 25)
      .attr('fill', '#4b5563') // gray-600
      .attr('stroke', '#fff')
      .attr('stroke-width', 3)
      .on('click', (event, d) => {
        event.stopPropagation();
        selectedNodeRef.current = d;
        setSelectedNodeId(d.id);
        
        // Set initial position
        setTimeout(() => {
          if (planetWrapperRef.current) {
            const sx = transformRef.current.applyX(d.x!);
            const sy = transformRef.current.applyY(d.y!);
            planetWrapperRef.current.style.left = `${sx - 25}px`;
            planetWrapperRef.current.style.top = `${sy - 25}px`;
            planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
          }
        }, 0);
      });

    // Node Labels
    node.append('text')
      .attr('dy', 40)
      .attr('text-anchor', 'middle')
      .text(d => d.title.length > 15 ? d.title.substring(0, 15) + '...' : d.title)
      .attr('fill', '#374151') // gray-700
      .attr('font-size', '12px')
      .attr('font-weight', '500');

    // Click on background clears selection
    svg.on('click', () => {
      selectedNodeRef.current = null;
      setSelectedNodeId(null);
    });

    // Tick update
    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as GraphNode).x!)
        .attr('y1', d => (d.source as GraphNode).y!)
        .attr('x2', d => (d.target as GraphNode).x!)
        .attr('y2', d => (d.target as GraphNode).y!);

      node
        .attr('transform', d => `translate(${d.x},${d.y})`);
        
      // Update Planet wrapper silently without re-renders
      if (selectedNodeRef.current && planetWrapperRef.current) {
         const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
         const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
         planetWrapperRef.current.style.left = `${sx - 25}px`;
         planetWrapperRef.current.style.top = `${sy - 25}px`;
         planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
      }
    });

    // Cleanup
    return () => {
      simulation.stop();
    };
  }, []);

  // Drag behavior generator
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
        
        if (selectedNodeId === event.subject.id && planetWrapperRef.current) {
           const sx = transformRef.current.applyX(event.x);
           const sy = transformRef.current.applyY(event.y);
           planetWrapperRef.current.style.left = `${sx - 25}px`;
           planetWrapperRef.current.style.top = `${sy - 25}px`;
           planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
        }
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
      
      {/* Background Dots placeholder */}
      <div 
        className="absolute inset-0 opacity-40 pointer-events-none z-[-1]" 
        style={{
          backgroundImage: 'radial-gradient(#d4d4d4 1px, transparent 1px)',
          backgroundSize: '20px 20px'
        }}
      ></div>

      {/* Planet Menu for the currently selected node */}
      {selectedNodeId && (
         <div 
           ref={planetWrapperRef}
           className="absolute pointer-events-auto origin-center"
           style={{
             width: '50px',
             height: '50px',
             transform: `scale(${transformRef.current.k})`,
           }}
         >
           <Planet
              centerContent={<div className="w-[50px] h-[50px] rounded-full opacity-0" />}
              open={true}
              hideOrbit={false}
              autoClose
              orbitRadius={80}
              bounceOnClose
              rotation={105}
              bounceDirection="BOTTOM"
           >
              {/* Actions */}
              <button 
                className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center hover:bg-gray-100 hover:scale-110 transition-transform"
                title="Open Editor"
                onClick={() => onNoteSelect(selectedNodeId)}
              >
                <span className="text-xl">📝</span>
              </button>
              <button 
                className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center hover:bg-gray-100 hover:scale-110 transition-transform"
                title="View Info"
              >
                <span className="text-xl">ℹ️</span>
              </button>
              <button 
                className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center hover:bg-gray-100 hover:scale-110 transition-transform"
                title="View Related Notes"
                onClick={() => onShowRelated(selectedNodeId)}
              >
                <span className="text-xl">🌐</span>
              </button>
              <button 
                className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center hover:bg-red-50 hover:scale-110 transition-transform text-red-500"
                title="Delete"
              >
                <span className="text-xl">🗑️</span>
              </button>
           </Planet>
         </div>
      )}

      {/* Floating Action Button (bottom right corner) */}
      <div className="absolute bottom-8 right-8 z-20 pointer-events-auto">
        <button className="w-14 h-14 rounded-full bg-[#e0e0e0] flex items-center justify-center shadow-lg hover:bg-[#d0d0d0] hover:scale-105 transition-all focus:outline-none focus:ring-2 focus:ring-gray-400">
          <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
        </button>
      </div>
    </div>
  );
};

export default WorkspaceGraphView;

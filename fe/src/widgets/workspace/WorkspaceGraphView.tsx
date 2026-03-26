import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Planet } from 'react-planet';
import BigBangTransition from '@/shared/components/BigBangTransition';
import LLMBottomPanel from './LLMBottomPanel';

// Types for D3 simulation
interface GraphNodeData {
  id: string; // Backend personal graph node identity, currently noteId-based
  noteId: string | null;
  title: string;
  isCore?: boolean;
  visibility?: string;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  noteId: string | null;
  title: string;
  isCore?: boolean;
  colorType?: 'cyan' | 'orange';
  isNew?: boolean;
  visibility?: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
}

interface WorkspaceGraphViewProps {
  nodesData: GraphNodeData[];
  edgesData?: { sourceNoteId: number; targetNoteId: number }[];
  onNoteSelect: (noteId: string) => void;
  onShowRelated: (noteId: string, x?: number, y?: number) => void;

  onManualConnect?: (nodeIds: string[]) => void;
  onManualDisconnect?: (selectedNodeIds: string[]) => void;
  onLLMComplete?: (title: string, content: string, sourceNodeIds: string[]) => void;
  selectedNodeId: string | null;
  onNodeFocus: (nodeId: string | null) => void;
  onDeleteNode?: (noteId: string, title?: string) => void;
  onDeleteSelected?: (selectedNodeIds: string[]) => void;
}

const WorkspaceGraphView: React.FC<WorkspaceGraphViewProps> = ({ nodesData, edgesData = [], onNoteSelect, onShowRelated, onManualConnect, onManualDisconnect, onLLMComplete, selectedNodeId, onNodeFocus, onDeleteNode, onDeleteSelected }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const planetWrapperRef = useRef<HTMLDivElement>(null);

  // Multi-select state
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [multiSelectedNodeIds, setMultiSelectedNodeIds] = useState<string[]>([]);

  // Refs for tracking state inside D3 events without triggering re-renders
  const isMultiSelectModeRef = useRef(isMultiSelectMode);
  const multiSelectedNodeIdsRef = useRef(multiSelectedNodeIds);



  useEffect(() => {
    isMultiSelectModeRef.current = isMultiSelectMode;
  }, [isMultiSelectMode]);

  useEffect(() => {
    multiSelectedNodeIdsRef.current = multiSelectedNodeIds;
  }, [multiSelectedNodeIds]);

  const svgSelectionRef = useRef<any>(null);
  const zoomBehaviorRef = useRef<any>(null);
  const simulationRef = useRef<d3.Simulation<GraphNode, undefined> | null>(null);

  const [bigBangState, setBigBangState] = useState<{ active: boolean, x?: number, y?: number, localX?: number, localY?: number, nodeId?: string }>({ active: false });

  const handleShowRelatedClick = (nodeId: string) => {
    if (selectedNodeRef.current && transformRef.current && containerRef.current && svgSelectionRef.current && zoomBehaviorRef.current) {
      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;
      const rect = containerRef.current.getBoundingClientRect();

      const nodeX = selectedNodeRef.current.x!;
      const nodeY = selectedNodeRef.current.y!;
      const currentK = transformRef.current.k;

      // Calculate Target Translate to bring the node to the exact center of viewport
      const centerTx = (width / 2) - nodeX * currentK;
      const centerTy = (height / 2) - nodeY * currentK;

      // Hide planet menu instantly so it doesn't distract
      onNodeFocus(null);

      // 1. Move the node to the absolute center of the screen smoothly
      // Pause pointer events to heavily optimize rendering load during complex animation
      svgSelectionRef.current
        .style('pointer-events', 'none')
        .transition()
        .duration(600)
        .ease(d3.easeCubicOut)
        .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(centerTx, centerTy).scale(currentK))
        .on('end', () => {
          // 2. Play the original extreme zoom & bigbang transition from the centered position
          const scale = 150;
          const centerX = width / 2;
          const centerY = height / 2;

          svgSelectionRef.current
            .transition()
            .duration(1900)
            .ease(d3.easeExpIn)
            .call(zoomBehaviorRef.current.scaleTo, scale, [centerX, centerY]);

          // Only transition the color to white so it seamlessly blends with the next core node.
          d3.select(containerRef.current)
            .select(`.node-circle-${nodeId}`)
            .transition()
            .duration(1900)
            .ease(d3.easeExpIn)
            .attr('fill', '#ffffff')
            .attr('filter', 'url(#glow-core)');

          // Fade out the node's title text so the camera doesn't zoom into giant text
          d3.select(containerRef.current)
            .select(`.node-text-${nodeId}`)
            .transition()
            .duration(1200)
            .style('opacity', 0);

          // Trigger the BigBangTransition overlay exactly at the screen center
          setBigBangState({
            active: true,
            x: rect.left + centerX,
            y: rect.top + centerY,
            localX: centerX,
            localY: centerY,
            nodeId
          });
        });
    }
  };

  // Refs to mutably track exact coordinates without React re-renders
  const selectedNodeRef = useRef<GraphNode | null>(null);
  const transformRef = useRef<d3.ZoomTransform>(d3.zoomIdentity);

  const isInitialRender = useRef(true);

  // Use a stringified version of the data to avoid infinite re-renders 
  // from parent components passing new array references on every render.
  const nodesHash = JSON.stringify(nodesData);

  // Safety sync for node deletion or external reset
  useEffect(() => {
    if (!selectedNodeId) {
      selectedNodeRef.current = null;
    }
  }, [selectedNodeId]);
  const edgesHash = JSON.stringify(edgesData);

  // Sync incoming selectedNodeId with internal selection state and trigger camera move
  useEffect(() => {
    if (!simulationRef.current || !containerRef.current || !svgSelectionRef.current || !zoomBehaviorRef.current) return;

    if (selectedNodeId && selectedNodeId !== 'graph') {
      const node = simulationRef.current.nodes().find(n => n.noteId === selectedNodeId || n.id === selectedNodeId);
      if (node && node.x !== undefined && node.y !== undefined && !node.isCore) {
        // Only select internally if not in multi-select mode
        if (!isMultiSelectModeRef.current) {
          selectedNodeRef.current = node;
          setMultiSelectedNodeIds([node.id]);

          // Explicitly update PlanetWrapper immediately to show it during the transition
          setTimeout(() => {
            if (planetWrapperRef.current && selectedNodeRef.current === node && transformRef.current) {
              const sx = transformRef.current.applyX(node.x!);
              const sy = transformRef.current.applyY(node.y!);
              planetWrapperRef.current.style.left = `${sx - 25}px`;
              planetWrapperRef.current.style.top = `${sy - 25}px`;
              planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
            }
          }, 0);
        }

        const width = containerRef.current.clientWidth;
        const height = containerRef.current.clientHeight;
        const targetK = Math.max(transformRef.current.k, 1.2);

        const centerTx = (width / 2) - node.x * targetK;
        const centerTy = (height / 2) - node.y * targetK;

        svgSelectionRef.current
          .transition()
          .duration(800)
          .ease(d3.easeCubicOut)
          .call(zoomBehaviorRef.current.transform, d3.zoomIdentity.translate(centerTx, centerTy).scale(targetK));
      }
    } else if (!selectedNodeId) {
      // Deselect
      selectedNodeRef.current = null;
      // We DO NOT clear multi-select here, because they have their own close handler.
      // The user said selectedNodeId governs the graph, but multi-select is a separate mode 
      // that bypasses the single selectedNodeId.
    }
  }, [selectedNodeId]);


  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    // Preserve old node positions and velocities
    const oldNodesMap = new Map<string, GraphNode>();
    if (simulationRef.current) {
      simulationRef.current.nodes().forEach(oldNode => {
        oldNodesMap.set(oldNode.id, oldNode);
      });
    }

    // Clear previous SVG if any (for hot reloading or data sync)
    d3.select(containerRef.current).select("svg").remove();

    // Calculate cluster center for new nodes to prevent sudden shifting
    let sumX = 0, sumY = 0, count = 0;
    oldNodesMap.forEach(n => {
      if (n.x !== undefined && n.y !== undefined) {
        sumX += n.x; sumY += n.y; count++;
      }
    });
    const cx = count > 0 ? sumX / count : width / 2;
    const cy = count > 0 ? sumY / count : height / 2;

    // Prepare data
    const nodes: GraphNode[] = nodesData.map((data, idx) => {
      const oldNode = oldNodesMap.get(data.id);
      return {
        id: data.id,
        noteId: data.noteId,
        title: data.title,
        isCore: data.isCore,
        colorType: idx % 2 === 0 ? 'cyan' : 'orange',
        isNew: isInitialRender.current ? false : !oldNode,
        visibility: data.visibility,
        // Restore previous positions so graph doesn't reshuffle
        // New nodes spawn near the existing cluster center with slight random offset
        x: oldNode ? oldNode.x : (cx + (Math.random() - 0.5) * 30),
        y: oldNode ? oldNode.y : (cy + (Math.random() - 0.5) * 30),
        vx: oldNode ? oldNode.vx : 0,
        vy: oldNode ? oldNode.vy : 0,
      };
    });

    // Connect links based on backend edge data
    const links: GraphLink[] = edgesData.map(edge => ({
      source: edge.sourceNoteId.toString(),
      target: edge.targetNoteId.toString()
    }));

    const svg = d3.select(containerRef.current)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', [0, 0, width, height]);

    // Define Glow Filters
    const defs = svg.append("defs");

    const createGlow = (id: string, stdDeviation: string = "8") => {
      const filter = defs.append("filter").attr("id", id).attr("x", "-300%").attr("y", "-300%").attr("width", "700%").attr("height", "700%");
      filter.append("feGaussianBlur").attr("stdDeviation", stdDeviation).attr("result", "coloredBlur");
      const feMerge = filter.append("feMerge");
      feMerge.append("feMergeNode").attr("in", "coloredBlur");
      feMerge.append("feMergeNode").attr("in", "SourceGraphic");
    };

    createGlow("glow-core", "12");
    createGlow("glow-cyan", "6");
    createGlow("glow-orange", "6");
    createGlow("glow-selected", "12"); // Stronger glow for selection bubble

    // Zoom container
    const g = svg.append('g');

    // Setup Zoom
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 200])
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

    // Restore previous zoom/pan state seamlessly
    if (transformRef.current && transformRef.current !== d3.zoomIdentity) {
      svg.call(zoom.transform as any, transformRef.current);
    }

    svgSelectionRef.current = svg;
    zoomBehaviorRef.current = zoom;

    // Setup Simulation
    const simulation = d3.forceSimulation<GraphNode>(nodes)
      .alpha(0.3) // Start gently to prevent violent explosion of existing nodes
      .force('link', d3.forceLink<GraphNode, GraphLink>(links).id(d => d.id).distance(120).strength(0.3)) // Pull connected nodes
      .force('charge', d3.forceManyBody().strength(-500))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.03))
      .force('y', d3.forceY(height / 2).strength(0.03))
      .force('collide', d3.forceCollide<GraphNode>().radius(50));

    // Draw Links
    const link = g.append('g')
      .attr('stroke', '#64748b') // slate-500
      .attr('stroke-opacity', 0.6)
      .selectAll('line')
      .data(links)
      .join('line')
      .attr('class', 'link-item')
      .attr('stroke-width', 1.5)
      .attr('x1', d => (d.source as GraphNode).x!)
      .attr('y1', d => (d.source as GraphNode).y!)
      .attr('x2', d => (d.target as GraphNode).x!)
      .attr('y2', d => (d.target as GraphNode).y!);

    // Draw Nodes
    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .attr('class', 'cursor-pointer node-group')
      .attr('transform', d => `translate(${d.x},${d.y})`)
      .call(drag(simulation) as any);

    // Selection Bubble (Behind the main circle, creates the cyan glowing aura)
    node.append('circle')
      .attr('class', d => `selection-bubble selection-bubble-${d.id}`)
      .attr('r', 0) // start small
      .attr('fill', 'rgba(56, 189, 248, 0.15)') // Light sky blue fill
      .attr('stroke', '#38bdf8') // Bright sky blue outline
      .attr('stroke-width', 4)
      .attr('filter', 'url(#glow-selected)')
      .style('opacity', 0)
      .style('pointer-events', 'none');


    // 👇 1. 빛 파장(Flare) 이펙트 (새 노드 전용)
    node.filter((d: any) => d.isNew)
      .append('circle')
      .attr('r', 0)
      .attr('fill', 'transparent')
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 4)
      .style('opacity', 1)
      .style('pointer-events', 'none')
      .transition()
      .duration(1200)
      .ease(d3.easeCircleOut)
      .attr('r', 100)
      .style('opacity', 0)
      .attr('stroke-width', 0)
      .remove();

    // 👇 2. Node Circles 본체
    const nodeCircles = node.append('circle')
      .attr('class', d => `node-circle node-circle-${d.id}`)
      .attr('r', (d: any) => d.isNew ? 0 : (d.isCore ? 35 : 12))
      .attr('fill', d => {
        if (d.isCore) return '#ffffff';
        return d.colorType === 'cyan' ? '#67e8f9' : '#fdba74';
      })
      .attr('filter', d => {
        if (d.isCore) return 'url(#glow-core)';
        return d.colorType === 'cyan' ? 'url(#glow-cyan)' : 'url(#glow-orange)';
      })
      .attr('stroke', d => d.isCore ? 'rgba(255,255,255,0.8)' : '#ffffff')
      .attr('stroke-width', d => d.isCore ? 0 : 1.5)
      .on('click', (event, d) => {
        event.stopPropagation();
        if (d.isCore) return; // Ignore click on core

        if (isMultiSelectModeRef.current) {
          // Multi-select mode handling
          setMultiSelectedNodeIds(prev => {
            if (prev.includes(d.id)) {
              return prev.filter(id => id !== d.id);
            } else {
              return [...prev, d.id];
            }
          });
          return;
        }

        // Toggle OFF if clicking the same currently selected node
        if (selectedNodeRef.current && selectedNodeRef.current.id === d.id) {
          selectedNodeRef.current = null;
          onNodeFocus(null);
          setMultiSelectedNodeIds([]);
          return;
        }

        selectedNodeRef.current = d;
        onNodeFocus(d.noteId || d.id);
        setMultiSelectedNodeIds([d.id]);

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

    // 👇 3. 새 노드 본체 통통 튀며 등장(Bounce)하는 애니메이션
    nodeCircles.filter((d: any) => d.isNew)
      .transition()
      .duration(500)
      .ease(d3.easeExpOut)
      .attr('r', (d: any) => d.isCore ? 45 : 22)
      .attr('fill', '#ffffff')
      .transition()
      .duration(700)
      .ease(d3.easeBounceOut)
      .attr('r', (d: any) => d.isCore ? 35 : 12)
      .attr('fill', (d: any) => {
        if (d.isCore) return '#ffffff';
        return d.colorType === 'cyan' ? '#67e8f9' : '#fdba74';
      });

    // Node Labels
    node.append('text')
      .attr('class', d => `node-text-${d.id}`)
      .attr('dy', d => d.isCore ? 55 : 28)
      .attr('text-anchor', 'middle')
      .text(d => d.title.length > 20 ? d.title.substring(0, 20) + '...' : d.title)
      .attr('fill', '#cbd5e1') // slate-300
      .attr('font-size', d => d.isCore ? '13px' : '11px')
      .attr('font-weight', d => d.isCore ? '700' : '400')
      .attr('letter-spacing', '0.5px')
      .style('pointer-events', 'none');

    svg.on('click', () => {
      selectedNodeRef.current = null;
      onNodeFocus(null);
      setIsMultiSelectMode(false);
      setMultiSelectedNodeIds([]);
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

    // Handle container resize (e.g. sidebar toggle)
    const resizeObserver = new ResizeObserver((entries) => {
      if (!entries.length || !containerRef.current) return;
      const { width: newWidth, height: newHeight } = entries[0].contentRect;

      // Update SVG viewBox to prevent scaling distortion
      svg.attr('viewBox', [0, 0, newWidth, newHeight]);

      // Update force centers so graph glides to new center
      simulation.force('center', d3.forceCenter(newWidth / 2, newHeight / 2));
      simulation.force('x', d3.forceX(newWidth / 2).strength(0.03));
      simulation.force('y', d3.forceY(newHeight / 2).strength(0.03));

      // Gently restart simulation if it was stopped
      if (simulation.alpha() < 0.1) {
        simulation.alpha(0.3).restart();
      }

      // Immediately sync orbit position during resize frame
      if (selectedNodeRef.current && planetWrapperRef.current) {
        const sx = transformRef.current.applyX(selectedNodeRef.current.x!);
        const sy = transformRef.current.applyY(selectedNodeRef.current.y!);
        planetWrapperRef.current.style.left = `${sx - 25}px`;
        planetWrapperRef.current.style.top = `${sy - 25}px`;
        planetWrapperRef.current.style.transform = `scale(${transformRef.current.k})`;
      }
    });

    resizeObserver.observe(containerRef.current);

    // Save simulation instance to extract positions on next update
    simulationRef.current = simulation;

    if (nodesData.length > 0) {
      isInitialRender.current = false;
    }

    // Cleanup
    return () => {
      resizeObserver.disconnect();
      simulation.stop();
    };
  }, [nodesHash, edgesHash]); // Rebuild graph when nodes or edges change

  // Sync D3 visual selection state smoothly without re-rendering SVG
  useEffect(() => {
    if (!containerRef.current) return;

    const isSelected = !!selectedNodeId && !isMultiSelectMode;
    const neighbors = new Set<string>();
    
    if (isSelected) {
      edgesData.forEach(edge => {
        const sNoteId = edge.sourceNoteId.toString();
        const tNoteId = edge.targetNoteId.toString();
        
        if (sNoteId === selectedNodeId || tNoteId === selectedNodeId) {
          const neighborNoteId = sNoteId === selectedNodeId ? tNoteId : sNoteId;
          // Map back to the exact graph ID (id) using nodesData
          const neighborNode = nodesData.find(n => n.noteId === neighborNoteId);
          if (neighborNode) {
            neighbors.add(neighborNode.id);
          }
        }
      });
    }

    const svg = d3.select(containerRef.current);

    // 1. Update the glowing blue aura behind nodes
    svg.selectAll('.selection-bubble')
      .transition()
      .duration(300)
      .ease(d3.easeBackOut.overshoot(1.5)) // Bouncy pop-out effect
      .style('opacity', (d: any) => {
        if (d.isCore) return 0;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(d.id)
          : selectedNodeId === d.id;
        return isSel ? 1 : 0;
      })
      .attr('r', (d: any) => {
        if (d.isCore) return 0;
        const isSel = isMultiSelectMode
          ? multiSelectedNodeIds.includes(d.id)
          : selectedNodeId === d.id;
        return isSel ? 22 : 0; // Expand from center natively
      });

    // 2. Highlight selected node + neighbors, dim others
    svg.selectAll('.node-group')
      .transition()
      .duration(300)
      .style('opacity', (d: any) => {
        if (!isSelected) return 1;
        // Robust ID check to handle both stable graph IDs and temp IDs
        const isSel = d.id === selectedNodeId || (d.noteId && d.noteId === selectedNodeId);
        const isTarget = isSel || neighbors.has(d.id);
        return isTarget ? 1 : 0.15;
      });

    // 3. Highlight connected links, dim others
    svg.selectAll('.link-item')
      .transition()
      .duration(300)
      .style('stroke-opacity', (d: any) => {
        if (!isSelected) return 0.6;
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;
        
        // Check if either side matches the selected node's graph ID or business ID
        const isRelated = sId === selectedNodeId || tId === selectedNodeId || 
                          (d.source as any).noteId === selectedNodeId || 
                          (d.target as any).noteId === selectedNodeId;
        
        return isRelated ? 1 : 0.05;
      })
      .attr('stroke-width', (d: any) => {
        if (!isSelected) return 1.5;
        const sId = (d.source as any).id || d.source;
        const tId = (d.target as any).id || d.target;
        const isRelated = sId === selectedNodeId || tId === selectedNodeId || 
                          (d.source as any).noteId === selectedNodeId || 
                          (d.target as any).noteId === selectedNodeId;
        return isRelated ? 3 : 1;
      });

  }, [isMultiSelectMode, multiSelectedNodeIds, selectedNodeId, nodesHash, edgesHash]);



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

        // Use selectedNodeRef instead of selectedNodeId to avoid React stale closure bug inside D3 boundary
        if (selectedNodeRef.current && selectedNodeRef.current.id === event.subject.id && planetWrapperRef.current) {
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

  // Map selected graph node IDs to note IDs expected by business APIs.
  const validNoteIdsForBusiness = multiSelectedNodeIds
    .map(graphId => nodesData.find(n => n.id === graphId)?.noteId)
    .filter(Boolean) as string[];

  return (
    <div className="w-full h-full relative bg-transparent overflow-hidden">
      {/* Container for SVG */}
      <div ref={containerRef} className="w-full h-full absolute inset-0 z-0"></div>

      {/* Planet Menu for the currently selected node */}
      {selectedNodeId && (
        <div
          key={selectedNodeId}
          ref={planetWrapperRef}
          className="absolute pointer-events-auto origin-center"
          style={{
            width: '50px',
            height: '50px',
            transform: `scale(${transformRef.current.k})`,
          }}
        >
          <Planet
            centerContent={
              <div
                className="w-[50px] h-[50px] rounded-full opacity-0 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onNodeFocus(null);
                  selectedNodeRef.current = null;
                  setMultiSelectedNodeIds([]);
                }}
              />
            }
            open={true}
            hideOrbit={false}
            orbitRadius={80}
            bounceOnClose
            rotation={105}
            bounceDirection="BOTTOM"
          >
            {/* Actions */}
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
              title="Open Editor"
              onClick={() => {
                if (selectedNodeRef.current && selectedNodeRef.current.noteId) {
                  onNoteSelect(selectedNodeRef.current.noteId);
                }
              }}
            >  <span className="text-[16px]">📝</span>
            </button>
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
              title="View Info"
            >
              <span className="text-[16px]">ℹ️</span>
            </button>
            <button
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                selectedNodeRef.current?.visibility === 'PRIVATE'
                  ? 'bg-slate-800 border border-slate-600 text-slate-500 cursor-not-allowed opacity-50'
                  : 'bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] hover:bg-slate-800 hover:border-blue-400 hover:scale-110 text-slate-200'
              }`}
              title={selectedNodeRef.current?.visibility === 'PRIVATE' ? '비공개 노트는 연관 탐색을 할 수 없습니다' : 'View Related Notes'}
              onClick={(e) => {
                if (selectedNodeRef.current?.visibility === 'PRIVATE') {
                  e.preventDefault();
                  return;
                }
                handleShowRelatedClick(selectedNodeId!);
              }}
              disabled={selectedNodeRef.current?.visibility === 'PRIVATE'}
            >
              <span className="text-[16px]">🌐</span>
            </button>
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-red-900/50 hover:border-red-500 hover:scale-110 transition-all text-red-400"
              title="Delete"
              onClick={() => {
                if (selectedNodeRef.current && selectedNodeRef.current.noteId && onDeleteNode) {
                  onDeleteNode(selectedNodeRef.current.noteId, selectedNodeRef.current.title);
                }
              }}
            >
              <span className="text-[16px]">🗑️</span>
            </button>
            {/* Multi Select */}
            <button
              className="w-10 h-10 bg-[#0f172a] border border-slate-500 shadow-[0_0_15px_rgba(0,0,0,0.5)] rounded-full flex items-center justify-center hover:bg-slate-800 hover:border-blue-400 hover:scale-110 transition-all text-slate-200"
              title="다중 선택"
              onClick={() => {
                setIsMultiSelectMode(true);
                onNodeFocus(null);
              }}
            >
              <span className="text-[16px]">☑️</span>
            </button>
          </Planet>
        </div>
      )}

      {/* Big Bang Transition Overlay */}
      {bigBangState.active && (
        <BigBangTransition
          isActive={true}
          originX={bigBangState.x}
          originY={bigBangState.y}
          onAnimationTriggerNavigate={() => {
            if (bigBangState.nodeId) {
              onShowRelated(bigBangState.nodeId, bigBangState.localX, bigBangState.localY);
              selectedNodeRef.current = null;
            }
          }}
          onAnimationComplete={() => {
            setBigBangState({ active: false });
          }}
        />
      )}

      {/* LLM Bottom Panel */}
      <LLMBottomPanel
        isVisible={!!selectedNodeId || isMultiSelectMode}
        isMultiSelectMode={isMultiSelectMode}
        selectedNodeIds={validNoteIdsForBusiness}
        onDeleteAll={() => {
          if (onDeleteSelected && validNoteIdsForBusiness.length > 0) {
            onDeleteSelected(validNoteIdsForBusiness);
            setMultiSelectedNodeIds([]);
            setIsMultiSelectMode(false);
            onNodeFocus(null);
            selectedNodeRef.current = null;
          }
        }}
        onManualConnect={() => {
          if (onManualConnect) {
            onManualConnect(validNoteIdsForBusiness);
          }
        }}
        onManualDisconnect={() => {
          if (onManualDisconnect) {
            onManualDisconnect(validNoteIdsForBusiness);
          }
        }}
        existingEdges={edgesData}
        onClearAll={() => setMultiSelectedNodeIds([])}
        onCancelMode={() => {
          setIsMultiSelectMode(false);
          setMultiSelectedNodeIds([]);
          onNodeFocus(null);
          selectedNodeRef.current = null;
        }}
        onSendComplete={(prompt, answer) => {
          if (onLLMComplete) {
            onLLMComplete(prompt, answer, validNoteIdsForBusiness);
          }
          setMultiSelectedNodeIds([]);
          setIsMultiSelectMode(false);
          onNodeFocus(null);
          selectedNodeRef.current = null;
        }}
      />
    </div>
  );
};

export default WorkspaceGraphView;

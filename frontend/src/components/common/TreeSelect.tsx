import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronRight, Check } from 'lucide-react';

interface TreeNode {
  id: number;
  name: string;
  parent: number | null;
  level: number;
  children: TreeNode[];
}

interface TreeSelectProps {
  options: any[]; // Flat array from API
  value: number | string | null;
  onChange: (value: number | string | null, name: string) => void;
  placeholder?: string;
  className?: string;
}

export const TreeSelect: React.FC<TreeSelectProps> = ({ options, value, onChange, placeholder = 'Выберите компанию', className = '' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [tree, setTree] = useState<TreeNode[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Build tree from flat array
  useEffect(() => {
    if (!options || options.length === 0) return;
    
    const nodeMap = new Map<number, TreeNode>();
    options.forEach(opt => {
      nodeMap.set(opt.id, { ...opt, children: [] });
    });

    const rootNodes: TreeNode[] = [];
    options.forEach(opt => {
      const node = nodeMap.get(opt.id);
      if (node) {
        if (opt.parent === null || opt.parent === undefined) {
          rootNodes.push(node);
        } else {
          const parentNode = nodeMap.get(opt.parent);
          if (parentNode) {
            parentNode.children.push(node);
          } else {
            rootNodes.push(node); // Fallback if parent missing
          }
        }
      }
    });
    setTree(rootNodes);
  }, [options]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getSelectedName = () => {
    if (!value) return '';
    // If value is ID
    const selected = options.find(o => o.id === value || o.name === value);
    return selected ? selected.name : value;
  };

  const renderNodes = (nodes: TreeNode[]) => {
    return nodes.map(node => (
      <div key={node.id} className="flex flex-col">
        <div 
          className={`flex items-center p-2 hover:bg-slate-50 cursor-pointer ${value === node.id || value === node.name ? 'bg-blue-50 text-blue-600 font-medium' : 'text-slate-700'}`}
          style={{ paddingLeft: `${(node.level || 0) * 1.5 + 0.5}rem` }}
          onClick={() => {
            onChange(node.id, node.name);
            setIsOpen(false);
          }}
        >
          {node.children.length > 0 ? (
            <ChevronRight className="w-4 h-4 mr-1 text-slate-400" />
          ) : (
            <div className="w-5" />
          )}
          <span className="flex-1 text-sm">{node.name}</span>
          {(value === node.id || value === node.name) && <Check className="w-4 h-4 text-blue-600" />}
        </div>
        {node.children.length > 0 && (
          <div className="border-l border-slate-100 ml-4">
            {renderNodes(node.children)}
          </div>
        )}
      </div>
    ));
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <div 
        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-bold text-enterprise-navy shadow-sm cursor-pointer flex justify-between items-center"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={getSelectedName() ? 'text-enterprise-navy' : 'text-slate-400 font-normal'}>
          {getSelectedName() || placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400" />
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-y-auto py-1">
          {tree.length > 0 ? renderNodes(tree) : <div className="p-3 text-xs text-slate-500 text-center">Нет данных</div>}
        </div>
      )}
    </div>
  );
};

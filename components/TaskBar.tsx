import React from 'react';
import type { Task } from '../types';
import { Icon } from './Icon';

interface TaskBarProps {
    tasks: Task[];
    activeTaskId: string | null;
    onSelectTask: (taskId: string) => void;
    onAddTask: () => void;
    onDeleteTask: (taskId: string) => void;
    disabled: boolean;
}

const TaskItem: React.FC<{
    task: Task;
    isActive: boolean;
    onSelect: () => void;
    onDelete: () => void;
}> = ({ task, isActive, onSelect, onDelete }) => {
    
    const totalBulk = task.bulkData.length;
    const sentBulk = task.bulkData.filter(b => b.sent).length;
    const isCompleted = totalBulk > 0 && sentBulk === totalBulk;
    
    // Set colors based on active state
    const topBg = isActive ? 'bg-blue-500' : 'bg-gray-700';
    const bottomBg = isActive ? 'bg-yellow-500' : 'bg-green-600';

    // Determine the text based on task state, prioritizing completion and sending status
    let bottomText: string;
    if (isCompleted) {
        bottomText = isActive ? 'End' : 'Completed';
    } else if (task.state === 'sending') {
        bottomText = isActive ? 'Sending' : 'Sending...';
    } else {
        bottomText = `Sent-${sentBulk}`;
    }
    
    const progress = totalBulk > 0 ? (sentBulk / totalBulk) * 100 : 0;
    
    return (
        <div
            className={`relative rounded-md overflow-hidden cursor-pointer transition-all duration-200 shadow-lg border-2 ${isActive ? 'border-blue-400' : 'border-gray-700'}`}
            onClick={onSelect}
            role="button"
            aria-pressed={isActive}
            tabIndex={0}
            onKeyPress={(e) => e.key === 'Enter' && onSelect()}
        >
            <div className={`px-2 py-1 ${topBg} text-white font-semibold flex justify-between items-center`}>
                <div className="flex items-center gap-1.5">
                    {isActive && <span className="font-bold text-lg leading-none">→</span>}
                    <span className="truncate">{task.name}</span>
                </div>
                <button
                    onClick={(e) => { e.stopPropagation(); onDelete(); }}
                    className="text-white/70 hover:text-white z-10 p-1 rounded-full hover:bg-black/20"
                    aria-label={`Delete ${task.name}`}
                >
                    <Icon name="close" className="w-3 h-3" />
                </button>
            </div>
            <div className={`${bottomBg} text-center text-sm py-1 text-black font-bold relative`}>
                <div className="absolute top-0 left-0 h-full bg-green-500/50" style={{ width: `${progress}%` }}></div>
                <span className="relative z-10">{bottomText}</span>
            </div>
        </div>
    );
};

export const TaskBar: React.FC<TaskBarProps> = ({ tasks, activeTaskId, onSelectTask, onAddTask, onDeleteTask, disabled }) => {
    return (
        <div className="p-3 bg-gray-900 border-b border-t border-gray-700">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                {tasks.map(task => (
                    <TaskItem
                        key={task.id}
                        task={task}
                        isActive={task.id === activeTaskId}
                        onSelect={() => onSelectTask(task.id)}
                        onDelete={() => onDeleteTask(task.id)}
                    />
                ))}
                <button
                    onClick={onAddTask}
                    disabled={disabled}
                    className="flex items-center justify-center min-h-[58px] bg-gray-800 hover:bg-gray-700/70 rounded-lg border-2 border-dashed border-gray-700 hover:border-teal-500 text-gray-500 hover:text-teal-400 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                    aria-label="Add new task"
                >
                    <Icon name="add" className="w-8 h-8" />
                </button>
            </div>
        </div>
    );
};
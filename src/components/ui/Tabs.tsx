import React, { HTMLAttributes, ReactNode, useState, Children, isValidElement, createContext, useContext, useMemo } from 'react';
import { TabList, Tab, TabValue, SelectTabEvent, SelectTabData } from '@fluentui/react-components';
import { cn } from '../../lib/utils';

interface TabsContextValue {
  activeTab: string;
  setActiveTab: (value: string) => void;
}

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

interface TabsProps extends HTMLAttributes<HTMLDivElement> {
  defaultValue: string;
  onValueChange?: (value: string) => void;
  children: ReactNode;
}

export function Tabs({ defaultValue, onValueChange, className, children, ...props }: TabsProps) {
  const [selectedValue, setSelectedValue] = useState<TabValue>(defaultValue);

  const handleTabSelect = (event: SelectTabEvent, data: SelectTabData) => {
    setSelectedValue(data.value);
    onValueChange?.(data.value as string);
  };

  const contextValue: TabsContextValue = {
    activeTab: selectedValue as string,
    setActiveTab: (value: string) => {
      setSelectedValue(value);
      onValueChange?.(value);
    },
  };

  // Extract tab triggers and panels from children
  const tabTriggers: Array<{ value: string; icon?: ReactNode; children: ReactNode }> = [];
  const tabPanels: Array<{ value: string; children: ReactNode }> = [];

  Children.forEach(children, (child) => {
    if (isValidElement(child)) {
      if (child.type === TabsList) {
        Children.forEach(child.props.children, (tabTrigger) => {
          if (isValidElement(tabTrigger) && tabTrigger.type === TabsTrigger) {
            tabTriggers.push({
              value: tabTrigger.props.value,
              icon: tabTrigger.props.icon,
              children: tabTrigger.props.children,
            });
          }
        });
      } else if (child.type === TabsContent) {
        tabPanels.push({
          value: child.props.value,
          children: child.props.children,
        });
      }
    }
  });

  return (
    <TabsContext.Provider value={contextValue}>
      <div className={cn('w-full', className)} {...props}>
        <TabList selectedValue={selectedValue} onTabSelect={handleTabSelect} data-fluent-component="true">
          {tabTriggers.map((trigger) => (
            <Tab key={trigger.value} value={trigger.value}>
              {trigger.icon}
              {trigger.children}
            </Tab>
          ))}
        </TabList>
        {tabPanels.map((panel) => {
          return panel.value === selectedValue ? (
            <div key={panel.value} className="mt-6 animate-fadeInUp">
              {panel.children}
            </div>
          ) : null;
        })}
      </div>
    </TabsContext.Provider>
  );
}

interface TabsListProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function TabsList({ className, children, ...props }: TabsListProps) {
  // This is now handled by TabList in Tabs component
  return <>{children}</>;
}

interface TabsTriggerProps extends HTMLAttributes<HTMLButtonElement> {
  value: string;
  icon?: ReactNode;
  children: ReactNode;
}

export function TabsTrigger({ value, icon, className, children, ...props }: TabsTriggerProps) {
  // Store props for parent Tabs component to extract
  // This component doesn't render itself, but provides data to Tabs
  return null;
}

interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
  value: string;
  children: ReactNode;
}

export function TabsContent({ value, className, children, ...props }: TabsContentProps) {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('TabsContent must be used within Tabs');
  }

  const { activeTab } = context;
  const isActive = activeTab === value;

  if (!isActive) {
    return null;
  }

  return (
    <div className={cn('mt-6 animate-fadeInUp', className)} {...props}>
      {children}
    </div>
  );
}

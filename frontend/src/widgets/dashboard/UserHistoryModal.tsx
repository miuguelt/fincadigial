import { useState } from 'react';
import { User } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from '@/shared/ui/common/UnifiedModal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import {
  UserAnimalsTab,
  UserManagementTab,
} from './user-history-modal/UserAnimalsAndManagementTabs';
import { UserHistoryFilters } from './user-history-modal/UserHistoryFilters';
import { UserMedicalActivitiesTab } from './user-history-modal/UserMedicalActivitiesTab';
import { UserStatsCards } from './user-history-modal/UserStatsCards';
import { UserTimelineTab } from './user-history-modal/UserTimelineTab';
import type { UserHistoryModalProps } from './user-history-modal/types';
import { useUserHistoryData } from './user-history-modal/useUserHistoryData';

export const UserHistoryModal = ({ user, onClose }: UserHistoryModalProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedActivityType, setSelectedActivityType] = useState<string>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<string>('all');
  const [activeTab, setActiveTab] = useState('timeline');

  const { records, filteredTimelineActivities, stats } = useUserHistoryData(
    user.identification,
    searchTerm,
    selectedActivityType,
    selectedDateRange
  );

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedActivityType('all');
    setSelectedDateRange('all');
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      size="6xl"
      description={`${user.fullname} • ${user.email}`}
      variant="compact"
      allowFullScreenToggle
    >
      <ModalHeader>
        <span className="flex items-center gap-2">
          <User className="w-5 h-5" aria-hidden="true" />
          Historial - {user.fullname}
          <Badge variant="secondary">{user.role}</Badge>
        </span>
      </ModalHeader>
      <ModalContent>
        <ModalBody>
          <UserStatsCards user={user} stats={stats} />

          <UserHistoryFilters
            searchTerm={searchTerm}
            selectedActivityType={selectedActivityType}
            selectedDateRange={selectedDateRange}
            onSearchChange={setSearchTerm}
            onActivityTypeChange={setSelectedActivityType}
            onDateRangeChange={setSelectedDateRange}
            onClear={handleClearFilters}
          />

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 h-auto gap-1">
              <TabsTrigger value="timeline">Línea de Tiempo</TabsTrigger>
              <TabsTrigger value="animals">Animales a Cargo</TabsTrigger>
              <TabsTrigger value="activities">Actividades Médicas</TabsTrigger>
              <TabsTrigger value="management">Gestión de Potreros</TabsTrigger>
            </TabsList>

            <TabsContent value="timeline" className="mt-4">
              <UserTimelineTab activities={filteredTimelineActivities} />
            </TabsContent>

            <TabsContent value="animals" className="mt-4">
              <UserAnimalsTab animals={records.userAnimals} />
            </TabsContent>

            <TabsContent value="activities" className="mt-4">
              <UserMedicalActivitiesTab
                diseases={records.userDiseases}
                controls={records.userControls}
              />
            </TabsContent>

            <TabsContent value="management" className="mt-4">
              <UserManagementTab fields={records.userFields} />
            </TabsContent>
          </Tabs>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
};

export default UserHistoryModal;

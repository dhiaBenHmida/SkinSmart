import React from 'react';
import { Button } from '@mui/material';
import ImportService from '../services/ImportService';

const ImportDataButton: React.FC = () => {
  const handleImport = async () => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.csv';
      
      input.onchange = async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = async (e) => {
            const content = e.target?.result as string;
            if (content) {
              try {
                await ImportService.importFromCsv(content);
                alert('Data imported successfully!');
              } catch (error) {
                console.error('Error importing data:', error);
                alert('Error importing data. Please check the console for details.');
              }
            }
          };
          reader.readAsText(file);
        }
      };
      
      input.click();
    } catch (error) {
      console.error('Error handling import:', error);
      alert('Error handling import. Please check the console for details.');
    }
  };

  return (
    <Button
      variant="contained"
      color="primary"
      onClick={handleImport}
    >
      Import CSV Data
    </Button>
  );
};

export default ImportDataButton; 